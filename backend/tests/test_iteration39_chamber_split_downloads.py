# Iteration 39: per-chamber split of plant power/water (/power 'chambers'), xlsx 'Podział na komory' sheets,
# usage range 'Prąd – <komora> (udział 1/N)', downsampling of long exports, time_window end-only, download endpoints
import io
import os
import time
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

import openpyxl
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL").rstrip("/")
API = f"{BASE_URL}/api"
SA = ("admin@chlewnia.pl", "Wentylacja!2026")
DEV = "kowalski-a"
PL = ZoneInfo("Europe/Warsaw")
SPLIT_HDR = ["Komora", "Woda m³", "Koszt wody zł", "Prąd kWh (udział)", "Koszt prądu zł", "Razem zł"]


def fmt(dt):
    return dt.astimezone(PL).strftime("%Y-%m-%dT%H:%M")


def wb_of(r):
    return openpyxl.load_workbook(io.BytesIO(r.content))


def rows_of(ws):
    return [[c for c in row] for row in ws.iter_rows(values_only=True)]


def find_row(rows, first):
    for i, r in enumerate(rows):
        if r and r[0] == first:
            return i
    return None


@pytest.fixture(scope="module")
def sa():
    s = requests.Session()
    s.headers.update({"Origin": BASE_URL})
    r = s.post(f"{API}/auth/login", json={"email": SA[0], "password": SA[1]})
    assert r.status_code == 200, r.text
    return s


@pytest.fixture(scope="module")
def active_cycle(sa):
    for ch in range(6):
        cs = sa.get(f"{API}/devices/{DEV}/cycles?chamber={ch}").json()["cycles"]
        for c in cs:
            if not c.get("end"):
                return c
    pytest.skip("no active cycle")


# --- /power chambers object ---
def test_power_chambers_object(sa, active_cycle):
    r = sa.get(f"{API}/devices/{DEV}/power")
    assert r.status_code == 200, r.text
    d = r.json()
    c = d["chambers"]
    assert set(c) >= {"water_l", "water_source", "occupied", "kwh"}
    assert len(c["water_l"]) == 6 and len(c["kwh"]) == 6
    assert c["water_source"] in ("counter", "daily")
    assert active_cycle["chamber"] in c["occupied"]
    assert abs(sum(c["kwh"]) - d["kwh"]) < 0.01
    for i in range(6):
        if i not in c["occupied"]:
            assert c["kwh"][i] == 0


def test_power_no_cycles_all_chambers(sa):
    # period before any cycle -> all chambers share
    r = sa.get(f"{API}/devices/{DEV}/power", params={"start": "2026-08-01T00:00", "end": "2026-08-03T00:00"})
    assert r.status_code == 200, r.text
    c = r.json()["chambers"]
    assert c["occupied"] == list(range(6))


def test_power_chlodnia(sa):
    r = sa.get(f"{API}/devices/chlodnia-01/power")
    assert r.status_code == 200, r.text
    c = r.json()["chambers"]
    assert len(c["kwh"]) == 3 and len(c["water_l"]) == 3


def test_time_window_end_only(sa):
    end = datetime.now(PL).replace(second=0, microsecond=0) - timedelta(hours=5)
    r = sa.get(f"{API}/devices/{DEV}/power", params={"end": fmt(end), "hours": 6})
    assert r.status_code == 200, r.text
    d = r.json()
    a, b = datetime.fromisoformat(d["from"]), datetime.fromisoformat(d["to"])
    assert abs((b - end).total_seconds()) < 1
    assert b - a == timedelta(hours=6)


# --- xlsx sheets ---
def test_power_xlsx_split_sheet(sa):
    r = sa.get(f"{API}/devices/{DEV}/power/xlsx")
    assert r.status_code == 200, r.text
    assert "attachment; filename=" in r.headers["content-disposition"] and ".xlsx" in r.headers["content-disposition"]
    wb = wb_of(r)
    assert wb.sheetnames == ["Podział na komory", "Prąd chlewni"]
    rows = rows_of(wb["Podział na komory"])
    h = find_row(rows, "Komora")
    assert h is not None and list(rows[h][:6]) == SPLIT_HDR
    data = rows[h + 1:h + 7]
    assert len(data) == 6 and all(r[0] for r in data)
    notes = " ".join(str(r[0]) for r in rows[h + 7:] if r and r[0])
    assert "podzielony równo" in notes and "Okres:" in notes


def test_history_xlsx_three_sheets(sa):
    r = sa.get(f"{API}/devices/{DEV}/history/xlsx", params={"chamber": 1, "hours": 24})
    assert r.status_code == 200, r.text
    wb = wb_of(r)
    assert len(wb.sheetnames) == 3
    assert wb.sheetnames[1:] == ["Podział na komory", "Prąd chlewni"]


def test_usage_range_xlsx_share_rows(sa, active_cycle):
    today = datetime.now(PL).date()
    r = sa.get(f"{API}/devices/{DEV}/usage/range/xlsx", params={"start": (today - timedelta(days=7)).isoformat(), "end": today.isoformat()})
    assert r.status_code == 200, r.text
    rows = rows_of(wb_of(r)["Podsumowanie"])
    share = [x for x in rows if x and isinstance(x[0], str) and x[0].startswith("Prąd – ")]
    assert share, rows
    assert any("(udział 1/" in x[0] for x in share)


# --- performance / downsampling ---
def test_cycle_history_export_fast(sa, active_cycle):
    t = time.time()
    r = sa.get(f"{API}/devices/{DEV}/history/xlsx", params={"chamber": active_cycle["chamber"], "cycle_id": active_cycle["id"]}, timeout=60)
    el = time.time() - t
    assert r.status_code == 200, r.text
    assert el < 10, f"cycle xlsx took {el:.1f}s"
    ws = wb_of(r).worksheets[0]
    ts = [row[0] for row in ws.iter_rows(values_only=True) if row and isinstance(row[0], str) and row[0][:2] == "20"]
    # >31 days -> 30-min buckets
    assert ts and all(x[14:16] in ("00", "30") and x[17:] == "00" for x in ts), ts[:5]


def test_cycle_history_csv(sa, active_cycle):
    t = time.time()
    r = sa.get(f"{API}/devices/{DEV}/history/csv", params={"chamber": active_cycle["chamber"], "cycle_id": active_cycle["id"]}, timeout=60)
    assert r.status_code == 200 and time.time() - t < 20


def test_30day_export_5min(sa):
    end = datetime.now(PL)
    t = time.time()
    r = sa.get(f"{API}/devices/{DEV}/history/xlsx", params={"chamber": 1, "start": fmt(end - timedelta(days=30)), "end": fmt(end)}, timeout=60)
    el = time.time() - t
    assert r.status_code == 200, r.text
    assert el < 10, f"30-day xlsx took {el:.1f}s"
    ws = wb_of(r).worksheets[0]
    ts = [row[0] for row in ws.iter_rows(values_only=True) if row and isinstance(row[0], str) and row[0][:2] == "20"]
    assert ts and all(int(x[14:16]) % 5 == 0 and x[17:] == "00" for x in ts), ts[:5]


def test_power_xlsx_30day_fast(sa):
    t = time.time()
    r = sa.get(f"{API}/devices/{DEV}/power/xlsx", params={"hours": 24 * 30}, timeout=60)
    assert r.status_code == 200, r.text
    assert time.time() - t < 10


def test_short_range_raw(sa):
    r = sa.get(f"{API}/devices/{DEV}/history/xlsx", params={"chamber": 1, "hours": 2})
    assert r.status_code == 200
    ts = [row[0] for row in wb_of(r).worksheets[0].iter_rows(values_only=True) if row and isinstance(row[0], str) and row[0][:2] == "20"]
    # raw data -> seconds not always 00
    assert len(ts) >= 1


# --- other download endpoints used by DownloadLink ---
@pytest.mark.parametrize("path,ext", [
    ("/devices/kowalski-a/cycles/export?fmt=xlsx", ".xlsx"),
    ("/devices/kowalski-a/cycles/export?fmt=csv", ".csv"),
    ("/farms/compare/xlsx", ".xlsx"),
    ("/devices/kowalski-a/techsheet.pdf", ".pdf"),
    ("/devices/kowalski-a/usage/range/csv?start=2026-12-01&end=2026-12-07", ".csv"),
])
def test_download_endpoints(sa, path, ext):
    r = sa.get(f"{API}{path}", timeout=60)
    assert r.status_code == 200, r.text[:300]
    cd = r.headers.get("content-disposition", "")
    assert "filename=" in cd and ext in cd, cd
    assert len(r.content) > 50
