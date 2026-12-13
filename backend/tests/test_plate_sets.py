import pytest
from conftest import make_friends, new_uuid, read_takeout, run_sql

OLYMPIC_PLATES = [
    {"color": "#E31B23", "weight": 25, "count": 2}, {"color": "#0066CC", "weight": 20, "count": 2},
    {"color": "#FFD700", "weight": 15, "count": 2}, {"color": "#009E49", "weight": 10, "count": 2},
    {"color": "#FFFFFF", "weight": 5, "count": 2}, {"color": "#E31B23", "weight": 2.5, "count": 2},
    {"color": "#0066CC", "weight": 2, "count": 2}, {"color": "#FFD700", "weight": 1.5, "count": 2},
    {"color": "#009E49", "weight": 1, "count": 2}, {"color": "#FFFFFF", "weight": 0.5, "count": 2},
]


@pytest.fixture
def public_sets() -> list[int]:
    """
    The public sets, added by the INSERT of V10__add_plate_sets.sql itself: the tests delete the rows of every table,
    the migration's too.
    """
    with open("db/migrations/V10__add_plate_sets.sql") as migration:
        sql = migration.read()
    insert = sql[sql.index("INSERT INTO plate_sets"):].strip().removesuffix(";")
    return [row[0] for row in run_sql(insert + " RETURNING id")]


def create_set(user, **overrides):
    return user.client.post("/v1/plate-sets", json={
        "name": "Home gym",
        "deadweight": 10,
        "plates": [{"color": "#ff0000", "weight": 5}, {"color": "#00FF00", "weight": 10}],
        **overrides,
    })


def test_list_contains_the_public_sets_and_the_own(make_user, public_sets):
    alice, bob = make_user(), make_user()
    own = create_set(alice).json()
    create_set(bob, name="Bob's")

    sets = alice.client.get("/v1/plate-sets").json()["plate_sets"]

    assert [s["name"] for s in sets] == ["Olympic Men's Barbell", "Olympic Women's Barbell", "Home gym"]
    men = sets[0]
    assert men["public"] is True and men["deadweight"] == 20 and men["client_uuid"] is None
    assert men["plates"] == OLYMPIC_PLATES
    assert sets[1]["deadweight"] == 15
    assert sets[2] == own


def test_create_stores_the_counts_of_the_plates(make_user):
    user = make_user()
    response = create_set(user, plates=[{"color": "#FF0000", "weight": 20, "count": 6}, {"color": "#00FF00", "weight": 5}])
    assert response.status_code == 201
    assert response.json()["plates"] == [
        {"color": "#FF0000", "weight": 20, "count": 6}, {"color": "#00FF00", "weight": 5, "count": 2},
    ]
    assert user.client.get("/v1/plate-sets").json()["plate_sets"][0]["plates"][0]["count"] == 6


def test_create_stores_the_plates_heaviest_first(make_user):
    user = make_user()
    client_uuid = new_uuid()

    response = create_set(user, name="  Garage  ", deadweight=20.411656, client_uuid=client_uuid, plates=[
        {"color": "#ff0000", "weight": 1.133981}, {"color": "#00ff00", "weight": 20.41166},
    ])

    assert response.status_code == 201, response.text
    body = response.json()
    assert body["name"] == "Garage" and body["public"] is False and body["client_uuid"] == client_uuid
    # Rounded to grams, so that pounds still convert back exactly
    assert body["deadweight"] == 20.412
    assert body["plates"] == [{"color": "#00FF00", "weight": 20.412, "count": 2}, {"color": "#FF0000", "weight": 1.134, "count": 2}]


def test_create_with_client_uuid_is_idempotent(make_user):
    user = make_user()
    client_uuid = new_uuid()

    first = create_set(user, client_uuid=client_uuid).json()
    retry = create_set(user, client_uuid=client_uuid, name="Other").json()

    assert first == retry
    assert len(user.client.get("/v1/plate-sets").json()["plate_sets"]) == 1


def test_validation(make_user):
    user = make_user()

    assert create_set(user, name="").status_code == 422
    assert create_set(user, name="x" * 26).status_code == 422
    assert create_set(user, deadweight=-1).status_code == 422
    assert create_set(user, deadweight=201).status_code == 422
    assert create_set(user, plates=[]).status_code == 422
    assert create_set(user, plates=[{"color": "red", "weight": 5}]).status_code == 422
    assert create_set(user, plates=[{"color": "#FF0000", "weight": 0}]).status_code == 422
    assert create_set(user, plates=[{"color": "#FF0000", "weight": 0.0001}]).status_code == 422
    assert create_set(user, plates=[{"color": "#FF0000", "weight": 101}]).status_code == 422
    assert create_set(user, plates=[{"color": "#FF0000", "weight": 5}, {"color": "#00FF00", "weight": 5}]).status_code == 422
    assert create_set(user, plates=[{"color": "#FF0000", "weight": w} for w in range(1, 22)]).status_code == 422
    # At least one plate for each side
    assert create_set(user, plates=[{"color": "#FF0000", "weight": 5, "count": 1}]).status_code == 422
    assert create_set(user, plates=[{"color": "#FF0000", "weight": 5, "count": 101}]).status_code == 422
    assert create_set(user, plates=[{"color": "#FF0000", "weight": 5, "count": 2.5}]).status_code == 422
    # A bar alone, e.g. for a machine loaded with plates
    assert create_set(user, deadweight=0).status_code == 201


def test_a_user_has_at_most_20_sets(make_user):
    user = make_user()
    for number in range(20):
        assert create_set(user, name=f"Set {number}").status_code == 201

    response = create_set(user, name="One more")

    assert response.status_code == 400
    assert response.json()["error"] == "InvalidUserActionError"


def test_update_replaces_the_set(make_user):
    user = make_user()
    plate_set = create_set(user).json()

    response = user.client.put(f"/v1/plate-sets/{plate_set['id']}", json={
        "name": "Renamed", "deadweight": 15, "plates": [{"color": "#123456", "weight": 2.5}],
    })

    assert response.status_code == 200, response.text
    assert response.json() == {**plate_set, "name": "Renamed", "deadweight": 15, "plates": [{"color": "#123456", "weight": 2.5, "count": 2}]}
    assert user.client.get("/v1/plate-sets").json()["plate_sets"] == [response.json()]


def test_public_sets_and_those_of_others_cant_be_changed(make_user, public_sets):
    alice, bob = make_user(), make_user()
    bobs = create_set(bob).json()
    payload = {"name": "Mine", "deadweight": 10, "plates": [{"color": "#123456", "weight": 2.5}]}

    for plate_set_id in [public_sets[0], bobs["id"], 999999]:
        response = alice.client.put(f"/v1/plate-sets/{plate_set_id}", json=payload)
        assert response.status_code == 404 and response.json()["error"] == "PlateSetNotFoundError"
        assert alice.client.delete(f"/v1/plate-sets/{plate_set_id}").status_code == 404

    assert len(bob.client.get("/v1/plate-sets").json()["plate_sets"]) == 3


def test_select_a_plate_set(make_user, public_sets):
    alice, bob = make_user(), make_user()
    own = create_set(alice).json()
    bobs = create_set(bob).json()
    assert alice.client.get("/v1/users/me").json()["plate_set_id"] is None

    assert alice.client.patch("/v1/users/me", json={"plate_set_id": public_sets[1]}).status_code == 200
    assert alice.client.get("/v1/users/me").json()["plate_set_id"] == public_sets[1]
    assert alice.client.patch("/v1/users/me", json={"plate_set_id": own["id"]}).status_code == 200
    assert alice.client.get("/v1/users/me").json()["plate_set_id"] == own["id"]

    # Another user's set or one that doesn't exist is rejected, the selection stays
    for plate_set_id in [bobs["id"], 999999]:
        response = alice.client.patch("/v1/users/me", json={"plate_set_id": plate_set_id})
        assert response.status_code == 404 and response.json()["error"] == "PlateSetNotFoundError"
    assert alice.client.get("/v1/users/me").json()["plate_set_id"] == own["id"]

    # The other settings keep it
    assert alice.client.patch("/v1/users/me", json={"weight_unit": 1}).status_code == 200
    assert alice.client.get("/v1/users/me").json()["plate_set_id"] == own["id"]

    # null is the default again
    assert alice.client.patch("/v1/users/me", json={"plate_set_id": None}).status_code == 200
    assert alice.client.get("/v1/users/me").json()["plate_set_id"] is None


def test_deleting_the_selected_set_selects_the_default(make_user):
    user = make_user()
    plate_set = create_set(user).json()
    assert user.client.patch("/v1/users/me", json={"plate_set_id": plate_set["id"]}).status_code == 200

    assert user.client.delete(f"/v1/plate-sets/{plate_set['id']}").status_code == 204

    assert user.client.get("/v1/users/me").json()["plate_set_id"] is None
    assert user.client.get("/v1/plate-sets").json()["plate_sets"] == []
    assert user.client.delete(f"/v1/plate-sets/{plate_set['id']}").status_code == 404


def test_others_dont_see_the_selection(make_user):
    alice, bob = make_user(), make_user()
    make_friends(alice, bob)
    plate_set = create_set(alice).json()
    alice.client.patch("/v1/users/me", json={"plate_set_id": plate_set["id"]})

    assert bob.client.get(f"/v1/users/{alice.id}").json().get("plate_set_id") is None


def test_takeout_contains_the_own_sets(make_user, public_sets):
    user = make_user()
    plate_set = create_set(user).json()
    user.client.patch("/v1/users/me", json={"plate_set_id": plate_set["id"]})

    data, _ = read_takeout(user.client.get("/v1/users/me/takeout"))

    assert data["account"]["plate_set_id"] == plate_set["id"]
    assert [(s["name"], s["deadweight"], s["plates"]) for s in data["plate_sets"]] == [
        ("Home gym", 10, [{"color": "#00FF00", "weight": 10, "count": 2}, {"color": "#FF0000", "weight": 5, "count": 2}])
    ]


def test_plate_sets_need_a_login(client):
    assert client.get("/v1/plate-sets").status_code == 401
