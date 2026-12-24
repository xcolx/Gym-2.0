from collections import Counter

import pytest

from app.core import request_stats


@pytest.fixture
def recorded(monkeypatch):
    """The counts of the requests sent in the test, which nothing writes to the database (see new_client)."""
    pending: dict[request_stats.StatKey, request_stats.StatValue] = {}
    monkeypatch.setattr(request_stats, "_pending", pending)
    return pending


def counts(recorded) -> Counter[tuple[str, str, int, str]]:
    result: Counter[tuple[str, str, int, str]] = Counter()
    for key, value in recorded.items():
        result[key.method, key.route, key.status, key.api_version] += value.requests
    return result


def test_list_endpoints_count_with_their_full_path(client, recorded):
    # Declared as "" in their routers
    client.get("/v1/workouts")
    client.get("/v1/exercises")

    assert counts(recorded) == {
        ("GET", "/v1/workouts", 401, "v1"): 1,
        ("GET", "/v1/exercises", 401, "v1"): 1,
    }


def test_path_parameters_count_together_per_resource(client, recorded):
    client.delete("/v1/workouts/1")
    client.delete("/v1/workouts/2")
    client.delete("/v1/workout-schemes/1")

    assert counts(recorded) == {
        ("DELETE", "/v1/workouts/{workout_id}", 401, "v1"): 2,
        ("DELETE", "/v1/workout-schemes/{workout_scheme_id}", 401, "v1"): 1,
    }


def test_unmatched_paths_count_together_without_a_route(client, recorded):
    client.get("/made-up")
    client.get("/v1/made-up")
    client.get("/v1/workouts/1/made-up")
    client.get("/v9/workouts")

    assert counts(recorded) == {("GET", "", 404, ""): 4}
