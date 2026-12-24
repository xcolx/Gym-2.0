"""
Sends the queued push notifications (push_service.deliver_due) as its own container, the push-worker service of
docker-compose.prod.yml:

    python -m app.jobs.push

It listens on the channel the API notifies when it queues notifications (push_outbox), so they go out right after the
commit, and otherwise wakes up when the next retry is due, the next workout has been in progress long enough to be
announced to the friends (push_service.announce_workouts) or a workout in progress wasn't changed for long enough to
remind the user to end it (push_service.remind_inactive_workouts), at the latest after POLL_SECONDS (also covers a notification
missed while it reconnected). SIGTERM (docker stop) lets it finish the notification it is sending and exit; the others
it claimed are sent once their lease is over.
"""
import contextlib
import logging
import os
import select
import signal
from types import FrameType
from typing import Any

from app.core.error_log import error_log
from app.db.queries.push import (
    OUTBOX_CHANNEL,
    seconds_until_next_announcement,
    seconds_until_next_due,
    seconds_until_next_reminder,
)
from app.db.session import SessionLocal, engine
from app.services.push_service import (
    FRIEND_WORKOUT_DELAY,
    WORKOUT_REMINDER_DELAY,
    Senders,
    announce_workouts,
    deliver_due,
    remind_inactive_workouts,
)

logger = logging.getLogger("app.jobs.push")

BATCH_SIZE = 50
POLL_SECONDS = 60
# The wait after an error, e.g. while the database restarts
ERROR_PAUSE_SECONDS = 5


class PushWorker:
    def __init__(self, senders: Senders):
        self._senders = senders
        self._stopping = False
        # Written to by stop(), so a wait ends right away (a signal handler can't end select() otherwise)
        self._wake_read, self._wake_write = os.pipe()
        os.set_blocking(self._wake_read, False)
        os.set_blocking(self._wake_write, False)
        self._pooled: Any = None
        self._listener: Any = None

    @property
    def stopping(self) -> bool:
        return self._stopping

    def stop(self) -> None:
        self._stopping = True
        with contextlib.suppress(BlockingIOError):  # Already woken
            os.write(self._wake_write, b"x")

    def listen(self) -> None:
        """
        Opens the connection that receives the notifications of the channel. Its own connection in autocommit mode, so
        LISTEN takes effect at once and the notifications arrive while it waits.
        """
        self._pooled = engine.raw_connection()
        self._listener = self._pooled.driver_connection
        self._listener.autocommit = True
        self._listener.cursor().execute(f"LISTEN {OUTBOX_CHANNEL}")

    def close(self) -> None:
        if self._pooled is not None:
            self._pooled.invalidate()  # Not returned to the pool, which doesn't expect autocommit
        self._pooled = self._listener = None

    def announce(self) -> None:
        """Announces the workouts that are due, in batches, each committed on its own."""
        with SessionLocal() as db:
            while not self._stopping:
                announced = announce_workouts(db, BATCH_SIZE)
                db.commit()
                if announced < BATCH_SIZE:
                    break

    def remind(self) -> None:
        """Reminds the users of the inactive workouts that are due, in batches, each committed on its own."""
        with SessionLocal() as db:
            while not self._stopping:
                reminded = remind_inactive_workouts(db, BATCH_SIZE)
                db.commit()
                if reminded < BATCH_SIZE:
                    break

    def drain(self) -> None:
        """Sends batches until fewer than a whole batch were due."""
        with SessionLocal() as db:
            while not self._stopping:
                if deliver_due(db, self._senders, BATCH_SIZE, stop=lambda: self._stopping) < BATCH_SIZE:
                    break

    def wait(self) -> None:
        """
        Until a notification is queued, the next retry, announcement or reminder is due, POLL_SECONDS passed or the
        worker is stopped.
        """
        with SessionLocal() as db:
            waits = [
                seconds_until_next_due(db),
                seconds_until_next_announcement(db, FRIEND_WORKOUT_DELAY),
                seconds_until_next_reminder(db, WORKOUT_REMINDER_DELAY),
            ]
        due = [max(wait, 0) for wait in waits if wait is not None]
        timeout = min([*due, POLL_SECONDS])
        self._sleep(timeout, listen=True)

    def _sleep(self, timeout: float, listen: bool) -> None:
        sources: list[Any] = [self._wake_read]
        if listen and self._listener is not None:
            sources.append(self._listener)
        readable, _, _ = select.select(sources, [], [], timeout)
        if self._listener is not None and self._listener in readable:
            self._listener.poll()
            self._listener.notifies.clear()  # One wake-up is enough, deliver_due takes whatever is due

    def run(self) -> None:
        logger.info("Sending push notifications (APNs: %s, Web Push: %s).",
                    "on" if self._senders.apns else "off", "on" if self._senders.web else "off")
        while not self._stopping:
            try:
                if self._listener is None:
                    # Before draining, so nothing queued in between is missed
                    self.listen()
                self.announce()
                self.remind()
                self.drain()
                if not self._stopping:
                    self.wait()
            except Exception:
                # Logged and tried again, the container keeps running. A notification that fails every time runs out of
                # attempts (each claim counts one).
                logger.exception("Sending push notifications failed.")
                self.close()
                self._sleep(ERROR_PAUSE_SECONDS, listen=False)
        self.close()
        logger.info("Stopped.")


def main() -> None:
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
    # httpx logs every request with its URL, which contains the device token or the subscription's endpoint
    logging.getLogger("httpx").setLevel(logging.WARNING)
    senders = Senders.from_settings()
    if senders.apns is None and senders.web is None:
        logger.warning("Neither APNS_PRIVATE_KEY nor VAPID_PRIVATE_KEY is set, no notifications are queued or sent.")
    worker = PushWorker(senders)

    def stop(signum: int, frame: FrameType | None) -> None:
        logger.info("Stopping after the notification being sent.")
        worker.stop()

    signal.signal(signal.SIGTERM, stop)
    signal.signal(signal.SIGINT, stop)
    with error_log.collecting("push-worker"):
        worker.run()


if __name__ == "__main__":
    main()
