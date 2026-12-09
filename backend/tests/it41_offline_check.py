# Iteration 41 helper: temporarily stop simulator of chlodnia-01 (simulated=false) to verify 'offline' alarm open/close; always restores simulated=true
import os
import sys
import time

import requests

BASE = os.environ["REACT_APP_BACKEND_URL"].rstrip("/")
API = f"{BASE}/api"
DEV = sys.argv[1] if len(sys.argv) > 1 else "chlodnia-01"
s = requests.Session()
s.headers.update({"Origin": BASE})
assert s.post(f"{API}/auth/login", json={"email": "admin@chlewnia.pl", "password": "Wentylacja!2026"}).status_code == 200


def offline_alarms():
    d = s.get(f"{API}/alarms", params={"device_id": DEV, "kind": "offline"}).json()
    return d["active"], d["history"]


try:
    print("before", [a["id"] for a in offline_alarms()[0]])
    r = s.patch(f"{API}/devices/{DEV}", json={"simulated": False})
    print("patch off", r.status_code)
    opened = None
    for i in range(14):
        time.sleep(5)
        act, _ = offline_alarms()
        if act:
            opened = act[0]
            print(f"OPEN after {(i + 1) * 5}s:", opened)
            break
    print("RESULT open:", bool(opened and opened["chamber"] is None))
    hold = float(os.environ.get("HOLD", "0"))
    if hold:
        print("holding offline", hold)
        time.sleep(hold)
finally:
    r = s.patch(f"{API}/devices/{DEV}", json={"simulated": True})
    print("patch on", r.status_code)
closed = None
for i in range(10):
    time.sleep(5)
    act, hist = offline_alarms()
    if opened and not any(a["id"] == opened["id"] for a in act):
        closed = next((a for a in hist if a["id"] == opened["id"]), None)
        print(f"CLOSED after {(i + 1) * 5}s:", closed)
        break
print("RESULT closed:", bool(closed and closed["end"]))
