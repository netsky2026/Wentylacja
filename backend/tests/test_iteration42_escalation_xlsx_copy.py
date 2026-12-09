# Iteration 42: alarm XLSX export, thresholds copy to all chambers, SMS escalation config + logic (SMS MOCKED)
import io
import os
import time
import uuid
from datetime import datetime, timedelta, timezone

import pytest
import requests
from bson import ObjectId
from openpyxl import load_workbook
from pymongo import MongoClient

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL").rstrip("/")
API = f"{BASE_URL}/api"
SA = ("admin@chlewnia.pl", "Wentylacja!2026")
KOW = "6ad7dcc3261e5ba3c23315b7"
MP = "6ad7dcb08b38a7c48f3db7d2"
DEV = "kowalski-a"
H = {"Origin": BASE_URL}
PW = "TestPass!2026"
TAG = uuid.uuid4().hex[:6]


def _env(key):
    for line in open("/app/backend/.env"):
        if line.startswith(key + "="):
            return line.split("=", 1)[1].strip().strip('"')


mdb = MongoClient(_env("MONGO_URL"))[_env("DB_NAME")]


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
    made, ids = {}, []
    for name, role, cids in [("viewer", "viewer", [KOW]), ("oper", "operator", [KOW]), ("adm", "admin", [KOW]), ("mpop", "operator", [MP])]:
        r = sa.post(f"{API}/users", json={"email": f"test_{name}_{TAG}@example.com", "password": PW, "role": role, "client_ids": cids})
        assert r.status_code == 200, r.text
        ids.append(r.json()["id"])
        made[name] = login(r.json()["email"])
    yield made
    for uid in ids:
        sa.delete(f"{API}/users/{uid}")


@pytest.fixture(scope="module")
def created_alarms():
    ids = []
    yield ids
    for i in ids:
        mdb.alarms.delete_one({"_id": i})


def fmt(dt):
    return dt.strftime("%Y-%m-%dT%H:%M")


# ---------- alarms XLSX ----------
class TestAlarmsXlsx:
    def test_xlsx_columns_and_filters(self, sa, created_alarms):
        now = datetime.now(timezone.utc)
        oid = ObjectId()
        mdb.alarms.insert_one({"_id": oid, "device_id": DEV, "client_id": KOW, "chamber": 2, "kind": "co2", "reason": "TEST_xlsx",
                               "start": (now - timedelta(hours=2)).isoformat(), "end": (now - timedelta(hours=1)).isoformat(),
                               "ack_by": "TEST_ack", "ack_at": (now - timedelta(minutes=90)).isoformat(),
                               "escalations": [{"to": "+48600100200", "at": now.isoformat(), "status": "not_configured", "error": None}]})
        created_alarms.append(oid)
        p = {"device_id": DEV, "start": fmt(now - timedelta(days=30)), "end": fmt(now + timedelta(hours=3))}
        r = sa.get(f"{API}/alarms/xlsx", params=p)
        assert r.status_code == 200, r.text
        assert "spreadsheet" in r.headers["content-type"]
        assert "alarmy" in r.headers.get("content-disposition", "")
        ws = load_workbook(io.BytesIO(r.content)).active
        rows = list(ws.iter_rows(values_only=True))
        hdr_idx = next(i for i, row in enumerate(rows) if row and row[0] == "Początek")
        assert list(rows[hdr_idx][:9]) == ["Początek", "Koniec", "Czas trwania min", "Komora", "Rodzaj", "Opis", "Potwierdził", "Potwierdzono", "Eskalacja SMS"]
        mine = [row for row in rows if row and "TEST_xlsx" in [row[5]]]
        assert len(mine) == 1
        assert mine[0][2] == 60 and mine[0][4] == "CO₂" and mine[0][6] == "TEST_ack"
        assert "+48600100200 (not_configured)" in mine[0][8]
        # filters
        r2 = sa.get(f"{API}/alarms/xlsx", params={**p, "chamber": 3})
        assert r2.status_code == 200
        assert not [row for row in load_workbook(io.BytesIO(r2.content)).active.iter_rows(values_only=True) if row and row[5] == "TEST_xlsx"]
        r3 = sa.get(f"{API}/alarms/xlsx", params={**p, "chamber": 2, "kind": "temp"})
        assert not [row for row in load_workbook(io.BytesIO(r3.content)).active.iter_rows(values_only=True) if row and row[5] == "TEST_xlsx"]
        r4 = sa.get(f"{API}/alarms/xlsx", params={**p, "chamber": 2, "kind": "co2"})
        assert [row for row in load_workbook(io.BytesIO(r4.content)).active.iter_rows(values_only=True) if row and row[5] == "TEST_xlsx"]

    def test_xlsx_viewer_ok_other_farm_404(self, users):
        now = datetime.now(timezone.utc)
        p = {"device_id": DEV, "start": fmt(now - timedelta(days=30)), "end": fmt(now)}
        assert users["viewer"].get(f"{API}/alarms/xlsx", params=p).status_code == 200
        assert users["mpop"].get(f"{API}/alarms/xlsx", params=p).status_code == 404

    def test_xlsx_bad_range_422(self, sa):
        now = datetime.now(timezone.utc)
        r = sa.get(f"{API}/alarms/xlsx", params={"device_id": DEV, "start": fmt(now), "end": fmt(now - timedelta(days=1))})
        assert r.status_code == 422


# ---------- thresholds copy ----------
class TestThresholdsCopy:
    def test_copy_to_all(self, sa, users):
        r = sa.put(f"{API}/devices/{DEV}/thresholds/1", json={"temp_min": 12, "temp_max": 27, "co2_max": 2900, "hum_max": 85})
        assert r.status_code == 200, r.text
        assert users["viewer"].post(f"{API}/devices/{DEV}/thresholds-copy/1").status_code == 403
        assert users["mpop"].post(f"{API}/devices/{DEV}/thresholds-copy/1").status_code == 404
        assert sa.post(f"{API}/devices/{DEV}/thresholds-copy/99").status_code == 404
        r = users["oper"].post(f"{API}/devices/{DEV}/thresholds-copy/1")
        assert r.status_code == 200, r.text
        th = r.json()["thresholds"]
        assert th["temp_min"] == 12 and th["temp_max"] == 27 and th["co2_max"] == 2900 and th["hum_max"] == 85
        for i in range(6):
            d = mdb.device_thresholds.find_one({"device_id": DEV, "chamber": i})
            assert d["temp_max"] == 27 and d["co2_max"] == 2900 and d["temp_min"] == 12 and d["hum_max"] == 85, (i, d)

    def test_restore(self, sa):
        for i in range(6):
            r = sa.put(f"{API}/devices/{DEV}/thresholds/{i}", json={"temp_min": None, "temp_max": 28, "co2_max": 3000, "hum_max": None})
            assert r.status_code == 200, r.text


# ---------- escalation config ----------
class TestEscalationConfig:
    def test_get_put_and_validation(self, sa, users):
        assert users["oper"].get(f"{API}/alarm-escalation").status_code == 403
        assert users["viewer"].get(f"{API}/alarm-escalation").status_code == 403
        r = users["adm"].get(f"{API}/alarm-escalation")
        assert r.status_code == 200, r.text
        assert {"enabled", "delay_min", "phones", "sms_sender", "sms_token_set"} <= set(r.json())
        for bad in (4, 61):
            assert sa.put(f"{API}/alarm-escalation", params={"client_id": KOW}, json={"enabled": True, "delay_min": bad, "phones": []}).status_code == 422
        assert sa.put(f"{API}/alarm-escalation", params={"client_id": KOW}, json={"enabled": True, "delay_min": 5, "phones": ["abc"]}).status_code == 422
        # token stored encrypted, never returned
        r = sa.put(f"{API}/alarm-escalation", params={"client_id": KOW},
                   json={"enabled": True, "delay_min": 5, "phones": ["+48600100200", "500 100-200"], "sms_sender": "TESTFerma", "sms_token": "TEST_tok_123"})
        assert r.status_code == 200, r.text
        j = r.json()
        assert j["sms_token_set"] is True and "TEST_tok_123" not in r.text and "sms_token" not in j
        assert j["phones"] == ["+48600100200", "500100200"]
        doc = mdb.alarm_settings.find_one({"_id": KOW})["escalation"]
        assert doc["sms_token_enc"] and "TEST_tok_123" not in str(doc["sms_token_enc"])
        # None keeps token
        r = sa.put(f"{API}/alarm-escalation", params={"client_id": KOW}, json={"enabled": True, "delay_min": 5, "phones": ["+48600100200", "500100200"], "sms_sender": ""})
        assert r.json()["sms_token_set"] is True
        # "" removes
        r = sa.put(f"{API}/alarm-escalation", params={"client_id": KOW}, json={"enabled": True, "delay_min": 5, "phones": ["+48600100200", "500100200"], "sms_sender": "", "sms_token": ""})
        assert r.json()["sms_token_set"] is False
        assert sa.get(f"{API}/alarm-escalation", params={"client_id": KOW}).json()["phones"] == ["+48600100200", "500100200"]


# ---------- escalation logic ----------
class TestEscalationLogic:
    def test_escalation_and_ack_stops(self, sa, users, created_alarms):
        now = datetime.now(timezone.utc)
        a1, a2 = ObjectId(), ObjectId()
        base = {"device_id": DEV, "client_id": KOW, "chamber": None, "end": None, "ack_by": None, "ack_at": None}
        mdb.alarms.insert_one({**base, "_id": a1, "kind": "test_esc", "reason": f"TEST_esc_full_{TAG}", "start": (now - timedelta(minutes=11)).isoformat()})
        mdb.alarms.insert_one({**base, "_id": a2, "kind": "test_esc2", "reason": f"TEST_esc_ack_{TAG}", "start": (now - timedelta(minutes=6)).isoformat()})
        created_alarms.extend([a1, a2])
        # wait for first escalation on a2, then ack it
        for _ in range(30):
            time.sleep(3)
            if mdb.alarms.find_one({"_id": a2}).get("escalations"):
                break
        e2 = mdb.alarms.find_one({"_id": a2}).get("escalations", [])
        assert len(e2) == 1 and e2[0]["to"] == "+48600100200" and e2[0]["status"] == "not_configured", e2
        r = users["oper"].post(f"{API}/alarms/{a2}/ack")
        assert r.status_code == 200 and r.json()["ack_at"]
        mdb.alarms.update_one({"_id": a2}, {"$set": {"start": (now - timedelta(minutes=20)).isoformat()}})
        # a1 should reach both phones
        for _ in range(30):
            time.sleep(3)
            if len(mdb.alarms.find_one({"_id": a1}).get("escalations", [])) >= 2:
                break
        e1 = mdb.alarms.find_one({"_id": a1}).get("escalations", [])
        assert [e["to"] for e in e1] == ["+48600100200", "500100200"], e1
        time.sleep(40)
        assert len(mdb.alarms.find_one({"_id": a1}).get("escalations", [])) == 2  # list exhausted, no more
        assert len(mdb.alarms.find_one({"_id": a2}).get("escalations", [])) == 1  # ack stopped escalation
        ev = list(mdb.plc_events.find({"message": {"$regex": f"Eskalacja alarmu → .*not_configured.*TEST_esc_full_{TAG}"}}))
        assert len(ev) == 2, ev
