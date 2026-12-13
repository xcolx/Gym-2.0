import logging
import signal
import threading
import time
from collections.abc import Callable, Iterator
from typing import Any

import httpx
import pytest
from conftest import FakeService, make_friends, run_sql

from app.jobs import push as job
from app.services import push_service
from app.services.push_clients import ApnsClient, WebPushClient

APNS_TOKEN = "cd" * 32


@pytest.fixture
def apple() -> FakeService:
    return FakeService()


@pytest.fixture
def worker(apns_key, vapid_key, apple) -> Iterator[job.PushWorker]:
    worker = job.PushWorker(push_service.Senders(apns=ApnsClient(apple.client()), web=None))
    yield worker
    worker.stop()
    worker.close()


@pytest.fixture
def running(worker) -> Iterator[job.PushWorker]:
    """The worker in its own thread, stopped at the end of the test."""
    thread = threading.Thread(target=worker.run, daemon=True)
    thread.start()
    yield worker
    worker.stop()
    thread.join(timeout=5)
    assert not thread.is_alive(), "The worker didn't stop"


@pytest.fixture
def chat(make_user, apns_key):
    """alice and bob are friends with a direct chat, bob has an iPhone"""
    alice, bob = make_user("alice"), make_user("bob")
    make_friends(alice, bob)
    response = bob.client.put("/v1/users/me/push-subscription",
                              json={"platform": "apns", "token": APNS_TOKEN, "sandbox": False})
    assert response.status_code == 204
    run_sql("DELETE FROM push_outbox")
    chat_id = alice.client.post("/v1/chats", json={"user_id": bob.id}).json()["id"]
    return alice, chat_id


def send_message(alice, chat_id: int, content: str = "Hello") -> None:
    response = alice.client.post(f"/v1/chats/{chat_id}/messages", data={"content": content})
    assert response.status_code == 201, response.text


def wait_until(condition, seconds: float = 5) -> bool:
    deadline = time.monotonic() + seconds
    while time.monotonic() < deadline:
        if condition():
            return True
        time.sleep(0.02)
    return condition()


def outbox_count() -> int:
    return run_sql("SELECT count(*) FROM push_outbox")[0][0]


def test_sends_right_after_the_commit(chat, apple, running, monkeypatch):
    monkeypatch.setattr(job, "POLL_SECONDS", 30)  # Only the NOTIFY can wake it in time
    alice, chat_id = chat
    assert wait_until(lambda: running._listener is not None)
    time.sleep(0.2)  # Waiting for notifications

    send_message(alice, chat_id, "Training at 6?")

    assert wait_until(lambda: len(apple.requests) == 1, seconds=3)
    assert wait_until(lambda: outbox_count() == 0)


def test_sends_what_was_queued_before_it_started(chat, apple, worker):
    alice, chat_id = chat
    send_message(alice, chat_id)
    send_message(alice, chat_id)
    thread = threading.Thread(target=worker.run, daemon=True)
    thread.start()

    assert wait_until(lambda: len(apple.requests) == 2)
    worker.stop()
    thread.join(timeout=5)


def test_drains_in_batches(chat, apple, worker, monkeypatch):
    monkeypatch.setattr(job, "BATCH_SIZE", 2)
    alice, chat_id = chat
    for _ in range(5):
        send_message(alice, chat_id)

    worker.drain()

    assert len(apple.requests) == 5
    assert outbox_count() == 0


def test_wait_ends_when_the_next_retry_is_due(chat, worker):
    alice, chat_id = chat
    send_message(alice, chat_id)
    run_sql("UPDATE push_outbox SET next_attempt_at = now() + interval '0.5 seconds'")
    worker.listen()

    started = time.monotonic()
    worker.wait()

    assert 0.3 < time.monotonic() - started < 3


def test_wait_without_notifications_polls(worker, monkeypatch):
    monkeypatch.setattr(job, "POLL_SECONDS", 0.3)
    worker.listen()

    started = time.monotonic()
    worker.wait()

    assert 0.2 < time.monotonic() - started < 2


def test_stop_ends_the_wait_at_once(worker, monkeypatch):
    monkeypatch.setattr(job, "POLL_SECONDS", 30)
    worker.listen()
    threading.Timer(0.2, worker.stop).start()

    started = time.monotonic()
    worker.wait()

    assert time.monotonic() - started < 2
    assert worker.stopping
    worker.stop()  # Twice is fine


def test_stop_while_sending_leaves_the_rest_for_later(chat, apple, worker):
    alice, chat_id = chat
    send_message(alice, chat_id)
    send_message(alice, chat_id)

    def stop_during_the_first(request):
        worker.stop()
        return httpx.Response(200)
    apple.respond = stop_during_the_first
    worker.drain()

    assert len(apple.requests) == 1
    # The other is still claimed, it is sent once its lease is over
    assert run_sql("SELECT attempts, next_attempt_at > now() + interval '4 minutes' FROM push_outbox") == [(1, True)]


def test_keeps_running_after_an_error(chat, apple, running, monkeypatch, caplog):
    monkeypatch.setattr(job, "ERROR_PAUSE_SECONDS", 0.1)
    monkeypatch.setattr(job, "POLL_SECONDS", 0.2)
    calls = []

    def fail_once(*args, **kwargs):
        calls.append(1)
        if len(calls) == 1:
            raise RuntimeError("database gone")
        return push_service.deliver_due(*args, **kwargs)
    monkeypatch.setattr(job, "deliver_due", fail_once)
    alice, chat_id = chat

    with caplog.at_level(logging.ERROR, logger="app.jobs.push"):
        send_message(alice, chat_id)
        assert wait_until(lambda: len(apple.requests) == 1)

    assert "Sending push notifications failed." in caplog.text


def test_main_stops_on_sigterm(apns_key, vapid_key, monkeypatch, caplog):
    handlers: dict[int, Callable[[int, Any], None]] = {}
    monkeypatch.setattr(job.signal, "signal", lambda signum, handler: handlers.setdefault(signum, handler))

    def run(worker):
        handlers[signal.SIGTERM](signal.SIGTERM, None)
        assert worker.stopping
        assert isinstance(worker._senders.apns, ApnsClient) and isinstance(worker._senders.web, WebPushClient)
    monkeypatch.setattr(job.PushWorker, "run", run)

    with caplog.at_level(logging.INFO, logger="app.jobs.push"):
        job.main()

    assert set(handlers) == {signal.SIGTERM, signal.SIGINT}
    assert "Stopping" in caplog.text
    assert logging.getLogger("httpx").level == logging.WARNING


def test_main_warns_without_keys(monkeypatch, caplog):
    monkeypatch.setattr(job.signal, "signal", lambda signum, handler: None)
    monkeypatch.setattr(job.PushWorker, "run", lambda worker: None)

    with caplog.at_level(logging.WARNING, logger="app.jobs.push"):
        job.main()

    assert "no notifications are queued or sent" in caplog.text
