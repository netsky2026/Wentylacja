# Iteration 38: plant power summary (/power), power xlsx, history xlsx/csv with start/end/cycle_id + 'Prąd chlewni' sheet
import io
import os
import uuid
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

import openpyxl
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL").rstrip("/")
API = f"{BASE_URL}/api"
SA = ("admin@chlewnia.pl", "Wentylacja!2026")
KOW = "6ad7dcc3261e5ba3c23315b7"
DEV = "kowalski-a"
H = {"Origin": BASE_URL}
PW = "TestPass!2026"
TAG = uuid.uuid4().hex[:6]
PL = ZoneInfo("Europe/Warsaw")


def fmt(dt):
    return dt.astimezone(PL).strftime("%Y-%m-%dT%H:%M")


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
def viewer(sa):
    r = sa.post(f"{API}/users", json={"email": f"test_viewer38_{TAG}@example.com", "password": PW, "role": "viewer", "client_ids": [KOW]})
    assert r.status_code == 200, r.text
    uid = r.json()["id"]
    yield login(r.json()["email"])
    sa.delete(f"{API}/users/{uid}")


@pytest.fixture(scope="module")
def cycle_id(sa):
    cs = sa.get(f"{API}/devices/{DEV}/cycles?chamber=0").json()["cycles"]
    if not cs:
        pytest.skip("no cycles for chamber 0")
    return cs[0]["id"]


# --- /power summary ---
def test_power_default_24h(sa):
    r = sa.get(f"{API}/devices/{DEV}/power")
    assert r.status_code == 200, r.text
    d = r.json()
    for k in ("kwh", "cost", "kw_avg", "kw_max", "samples", "rate", "from", "to"):
        assert k in d
    span = datetime.fromisoformat(d["to"]) - datetime.fromisoformat(d["from"])
    assert abs(span.total_seconds() - 86400) < 5
    assert d["samples"] > 0 and d["kwh"] > 0
    assert d["kw_max"] >= d["kw_avg"]


def test_power_start_end_local(sa):
    now = datetime.now(PL)
    r = sa.get(f"{API}/devices/{DEV}/power", params={"start": fmt(now - timedelta(hours=2)), "end": fmt(now)})
    assert r.status_code == 200, r.text
    d = r.json()
    a = datetime.fromisoformat(d["from"])
    # local -> utc conversion check
    assert abs((a - (now - timedelta(hours=2)).replace(second=0, microsecond=0)).total_seconds()) < 61
    assert 0 < d["samples"] <= 2 * 3600 / 15 + 10
    full = sa.get(f"{API}/devices/{DEV}/power").json()
    assert d["kwh"] <= full["kwh"]


@pytest.mark.parametrize("params", [
    {"start": "2026-12-10T10:00", "end": "2026-12-09T10:00"},
    {"start": "garbage", "end": "2026-12-09T10:00"},
    {"start": "2024-01-01T00:00", "end": "2026-12-01T00:00"},
    {"start": "2026-12-10T10:00", "end": "2026-12-10T10:00"},
])
def test_power_invalid_ranges(sa, params):
    r = sa.get(f"{API}/devices/{DEV}/power", params=params)
    assert r.status_code == 422, (params, r.status_code, r.text)


def test_power_cost_uses_rate(sa):
    orig = sa.get(f"{API}/rates", params={"client_id": KOW}).json()
    try:
        assert sa.put(f"{API}/rates", params={"client_id": KOW}, json={"kwh": 0.5, "m3": orig.get("m3")}).status_code == 200
        d = sa.get(f"{API}/devices/{DEV}/power").json()
        assert d["rate"] == 0.5 and abs(d["cost"] - round(d["kwh"] * 0.5, 2)) < 0.02
        assert sa.put(f"{API}/rates", params={"client_id": KOW}, json={"kwh": None, "m3": orig.get("m3")}).status_code == 200
        d = sa.get(f"{API}/devices/{DEV}/power").json()
        assert d["rate"] is None and d["cost"] is None
    finally:
        sa.put(f"{API}/rates", params={"client_id": KOW}, json={"kwh": orig.get("kwh"), "m3": orig.get("m3")})
    assert sa.get(f"{API}/rates", params={"client_id": KOW}).json() == orig


def test_power_viewer_access(viewer):
    assert viewer.get(f"{API}/devices/{DEV}/power").status_code == 200
    assert viewer.get(f"{API}/devices/chlodnia-01/power").status_code == 404
    assert viewer.get(f"{API}/devices/chlodnia-01/power/xlsx").status_code == 404
    assert viewer.get(f"{API}/devices/chlodnia-01/history/xlsx?chamber=0").status_code == 404


def test_power_unauth():
    assert requests.get(f"{API}/devices/{DEV}/power").status_code == 401


# --- power xlsx ---
def test_power_xlsx(sa):
    now = datetime.now(PL)
    r = sa.get(f"{API}/devices/{DEV}/power/xlsx", params={"start": fmt(now - timedelta(hours=3)), "end": fmt(now)})
    assert r.status_code == 200, r.text
    assert "spreadsheetml" in r.headers["content-type"]
    wb = openpyxl.load_workbook(io.BytesIO(r.content))
    assert wb.sheetnames == ["Podział na komory", "Prąd chlewni"]  # iter39 split sheet
    ws = wb["Prąd chlewni"]
    hdr = [c.value for c in ws[1]][:5]
    # header might be offset if logo row; locate header
    rows = [[c.value for c in row] for row in ws.iter_rows()]
    hi = next(i for i, row in enumerate(rows) if row and row[0] == "Czas")
    assert rows[hi][:5] == ["Czas", "Moc kW", "Licznik kWh", "Woda chlewni l/min", "Licznik wody chlewni l"], hdr
    labels = [row[0] for row in rows]
    for lab in ("Zużycie prądu w okresie kWh", "Średnia moc kW", "Maks. moc kW", "Koszt prądu zł"):
        assert lab in labels


# --- history xlsx/csv ---
def _sheet_rows(ws):
    return [[c.value for c in row] for row in ws.iter_rows()]


def test_history_xlsx_range_two_sheets(sa):
    now = datetime.now(PL)
    r = sa.get(f"{API}/devices/{DEV}/history/xlsx", params={"chamber": 0, "start": fmt(now - timedelta(hours=1)), "end": fmt(now)})
    assert r.status_code == 200, r.text
    wb = openpyxl.load_workbook(io.BytesIO(r.content))
    assert len(wb.sheetnames) == 3 and wb.sheetnames[1:] == ["Podział na komory", "Prąd chlewni"], wb.sheetnames  # iter39
    rows = _sheet_rows(wb[wb.sheetnames[0]])
    hi = next(i for i, row in enumerate(rows) if row and row[0] == "Czas")
    assert rows[hi][7:9] == ["Woda komory l/min", "Licznik wody komory l"]
    data = rows[hi + 1:]
    assert len(data) > 10
    assert any(isinstance(x[7], (int, float)) for x in data), "water_lpm column empty"
    prow = _sheet_rows(wb["Prąd chlewni"])
    assert len(prow) > 10
    assert "kowalski-a_komora1_" in r.headers.get("content-disposition", "")


def test_history_xlsx_cycle(sa, cycle_id):
    r = sa.get(f"{API}/devices/{DEV}/history/xlsx", params={"chamber": 0, "cycle_id": cycle_id})
    assert r.status_code == 200, r.text
    wb = openpyxl.load_workbook(io.BytesIO(r.content))
    assert "Prąd chlewni" in wb.sheetnames


def test_history_unknown_cycle_404(sa):
    for fmt_ in ("xlsx", "csv"):
        for cid in ("000000000000000000000000", "notanid"):
            r = sa.get(f"{API}/devices/{DEV}/history/{fmt_}", params={"chamber": 0, "cycle_id": cid})
            assert r.status_code == 404, (fmt_, cid, r.status_code)


def test_history_csv_range_and_cycle(sa, cycle_id):
    now = datetime.now(PL)
    r = sa.get(f"{API}/devices/{DEV}/history/csv", params={"chamber": 0, "start": fmt(now - timedelta(hours=1)), "end": fmt(now)})
    assert r.status_code == 200
    lines = r.content.decode("utf-8-sig").strip().split("\n")
    assert lines[0].endswith("woda_l_min;licznik_wody_l")
    assert len(lines) > 10 and len(lines[1].split(";")) == 9
    r2 = sa.get(f"{API}/devices/{DEV}/history/csv", params={"chamber": 0, "cycle_id": cycle_id})
    assert r2.status_code == 200 and r2.text.count("\n") > 1


def test_history_legacy_hours(sa):
    r = sa.get(f"{API}/devices/{DEV}/history/csv", params={"chamber": 0, "hours": 1})
    assert r.status_code == 200
    n = r.text.count("\n")
    assert 10 < n < 400, n
    r = sa.get(f"{API}/devices/{DEV}/history/xlsx", params={"chamber": 0, "hours": 1})
    assert r.status_code == 200


def test_history_invalid_range_and_chamber(sa):
    assert sa.get(f"{API}/devices/{DEV}/history/xlsx", params={"chamber": 0, "start": "2026-12-10T10:00", "end": "2026-12-01T10:00"}).status_code == 422
    assert sa.get(f"{API}/devices/{DEV}/history/csv", params={"chamber": 9}).status_code == 404


# --- cycle power allocation regression ---
def test_cycle_kwh_chamber(sa):
    cs = sa.get(f"{API}/devices/{DEV}/cycles?chamber=0").json()["cycles"]
    for c in cs:
        assert c["kwh_chamber"] <= c["kwh"] + 0.05 or c["kwh"] == 0
