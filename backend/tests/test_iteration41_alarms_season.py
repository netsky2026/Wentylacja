# Iteration 41: alarm tracking (collection 'alarms'), GET /api/alarms, POST /api/alarms/{id}/ack, PUT /api/devices/{id}/season
import os
import time
import uuid

import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL").rstrip("/")
API = f"{BASE_URL}/api"
SA = ("admin@chlewnia.pl", "Wentylacja!2026")
KOW = "6ad7dcc3261e5ba3c23315b7"
MP = "6ad7dcb08b38a7c48f3db7d2"
DEV = "kowalski-a"
CH = 4
H = {"Origin": BASE_URL}
PW = "TestPass!2026"
TAG = uuid.uuid4().hex[:6]


def login(email, pw=PW):
    s = requests.Session()
    s.headers.update(H)
    r = s.post(f"{API}/auth/login", json={"email": email, "password": pw})
    assert r.status_code == 200, r.text
    return s


@pytest.fixture(scope="module")
def sa():
    return login(*SA)


@pytest.fixture(scope="module")
def users(sa):
    made = {}
    ids = []
    for name, role, cids in [("viewer", "viewer", [KOW]), ("oper", "operator", [KOW]), ("mpop", "operator", [MP])]:
        r = sa.post(f"{API}/users", json={"email": f"test_{name}_{TAG}@example.com", "password": PW, "role": role, "client_ids": cids})
        assert r.status_code == 200, r.text
        ids.append(r.json()["id"])
        made[name] = login(r.json()["email"])
    yield made
    for uid in ids:
        sa.delete(f"{API}/users/{uid}")


@pytest.fixture(scope="module")
def triggered(sa):
    """Open a temp alarm on chamber CH by lowering temp_max, then restore."""
    r = sa.put(f"{API}/devices/{DEV}/thresholds/{CH}", json={"temp_max": 5, "co2_max": 3000})
    assert r.status_code == 200, r.text
    alarm = None
    for _ in range(12):
        time.sleep(2)
        act = sa.get(f"{API}/alarms", params={"device_id": DEV, "chamber": CH, "kind": "temp"}).json()["active"]
        if act:
            alarm = act[0]
            break
    yield alarm
    sa.put(f"{API}/devices/{DEV}/thresholds/{CH}", json={"temp_max": 28, "co2_max": 3000})


# --- alarm open/list ---
def test_alarm_opened(triggered):
    assert triggered is not None, "temp alarm not opened within 24s"
    assert triggered["device_id"] == DEV and triggered["chamber"] == CH and triggered["kind"] == "temp"
    assert triggered["end"] is None and triggered["ack_at"] is None and isinstance(triggered["id"], str)
    assert "_id" not in triggered and "5.0" in triggered["reason"]


def test_single_open_alarm_no_duplicates(sa, triggered):
    time.sleep(6)
    act = sa.get(f"{API}/alarms", params={"device_id": DEV, "chamber": CH, "kind": "temp"}).json()["active"]
    assert len(act) == 1


def test_list_filters_and_history(sa, triggered):
    d = sa.get(f"{API}/alarms", params={"device_id": DEV, "days": 30}).json()
    assert set(d) == {"active", "history"}
    assert all(a["end"] is None for a in d["active"]) and all(a["end"] for a in d["history"])
    assert any(a["chamber"] == 2 and a["ack_by"] for a in d["history"])  # pre-existing closed+acked
    d2 = sa.get(f"{API}/alarms", params={"device_id": DEV, "chamber": 2}).json()
    assert all(a["chamber"] == 2 for a in d2["active"] + d2["history"])
    d3 = sa.get(f"{API}/alarms", params={"device_id": DEV, "kind": "co2"}).json()
    assert all(a["kind"] == "co2" for a in d3["active"] + d3["history"])
    assert sa.get(f"{API}/alarms", params={"device_id": DEV, "kind": "bogus"}).status_code == 422
    assert sa.get(f"{API}/alarms", params={"device_id": "nope"}).status_code == 404


def test_visibility(users):
    assert users["viewer"].get(f"{API}/alarms", params={"device_id": DEV}).status_code == 200
    assert users["viewer"].get(f"{API}/alarms", params={"device_id": "chlodnia-01"}).status_code == 404
    assert users["mpop"].get(f"{API}/alarms", params={"device_id": DEV}).status_code == 404
    assert requests.get(f"{API}/alarms", params={"device_id": DEV}).status_code == 401


# --- ack ---
def test_ack_permissions_and_once(sa, users, triggered):
    aid = triggered["id"]
    assert users["viewer"].post(f"{API}/alarms/{aid}/ack").status_code == 403
    assert users["mpop"].post(f"{API}/alarms/{aid}/ack").status_code == 404
    assert users["oper"].post(f"{API}/alarms/bad-id/ack").status_code == 404
    assert users["oper"].post(f"{API}/alarms/000000000000000000000000/ack").status_code == 404
    r = users["oper"].post(f"{API}/alarms/{aid}/ack")
    assert r.status_code == 200, r.text
    first = r.json()
    assert first["ack_at"] and first["ack_by"] and first["id"] == aid
    r2 = sa.post(f"{API}/alarms/{aid}/ack")
    assert r2.status_code == 200 and r2.json()["ack_at"] == first["ack_at"] and r2.json()["ack_by"] == first["ack_by"]
    act = sa.get(f"{API}/alarms", params={"device_id": DEV, "chamber": CH, "kind": "temp"}).json()["active"]
    assert act[0]["ack_at"] == first["ack_at"]


def test_alarm_closes_after_restore(sa, triggered):
    aid = triggered["id"]
    assert sa.put(f"{API}/devices/{DEV}/thresholds/{CH}", json={"temp_max": 28, "co2_max": 3000}).status_code == 200
    closed = None
    for _ in range(12):
        time.sleep(2)
        d = sa.get(f"{API}/alarms", params={"device_id": DEV, "chamber": CH}).json()
        closed = next((a for a in d["history"] if a["id"] == aid), None)
        if closed:
            break
    assert closed and closed["end"], "alarm not closed after threshold restore"
    assert not any(a["id"] == aid for a in d["active"])


# --- season ---
def test_season(sa, users):
    try:
        assert users["viewer"].put(f"{API}/devices/{DEV}/season", json={"season": 1}).status_code == 403
        assert users["mpop"].put(f"{API}/devices/{DEV}/season", json={"season": 1}).status_code == 404
        assert users["oper"].put(f"{API}/devices/{DEV}/season", json={"season": 3}).status_code == 422
        assert users["oper"].put(f"{API}/devices/{DEV}/season", json={"season": -1}).status_code == 422
        r = users["oper"].put(f"{API}/devices/{DEV}/season", json={"season": 2})
        assert r.status_code == 200 and r.json() == {"season": 2}
        devs = {d["device_id"]: d for d in users["viewer"].get(f"{API}/devices").json()["devices"]}
        assert devs[DEV]["season"] == 2
        r = sa.put(f"{API}/devices/{DEV}/season", json={"season": 0})
        assert r.status_code == 200
        devs = {d["device_id"]: d for d in sa.get(f"{API}/devices").json()["devices"]}
        assert devs[DEV]["season"] == 0 and "season" in devs["chlodnia-01"]
    finally:
        r = sa.put(f"{API}/devices/{DEV}/season", json={"season": None})
        assert r.status_code == 200 and r.json() == {"season": None}
