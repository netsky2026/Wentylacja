# Restore kowalski-a escalation + thresholds after iteration 42 tests
import os
import requests
from pymongo import MongoClient

B = os.environ["REACT_APP_BACKEND_URL"].rstrip("/") + "/api"
s = requests.Session()
s.headers.update({"Origin": os.environ["REACT_APP_BACKEND_URL"].rstrip("/")})
assert s.post(f"{B}/auth/login", json={"email": "admin@chlewnia.pl", "password": "Wentylacja!2026"}).status_code == 200
r = s.put(f"{B}/alarm-escalation", params={"client_id": "6ad7dcc3261e5ba3c23315b7"},
          json={"enabled": False, "delay_min": 5, "phones": [], "sms_sender": "", "sms_token": ""})
print("esc", r.status_code, r.json())
for i in range(6):
    r = s.put(f"{B}/devices/kowalski-a/thresholds/{i}", json={"temp_min": None, "temp_max": 28, "co2_max": 3000, "hum_max": None})
    print("th", i, r.status_code)
env = dict(l.strip().split("=", 1) for l in open("/app/backend/.env") if "=" in l)
db = MongoClient(env["MONGO_URL"].strip('"'))[env["DB_NAME"].strip('"')]
print("thresholds", list(db.device_thresholds.find({"device_id": "kowalski-a"}, {"_id": 0})))
print("leftover TEST alarms", db.alarms.count_documents({"reason": {"$regex": "^TEST_"}}))
print("other alarms with escalations", [(a["device_id"], a["kind"], a["start"], len(a["escalations"])) for a in db.alarms.find({"escalations.0": {"$exists": True}, "reason": {"$not": {"$regex": "^TEST_"}}})])
