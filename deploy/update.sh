#!/usr/bin/env bash
# Aktualizacja do najnowszej wersji z GitHuba. Uruchom: sudo bash deploy/update.sh
set -euo pipefail
cd "$(dirname "$0")"
before=$(git -C .. rev-parse HEAD)
git -C .. pull
docker compose up -d --build
# broker restartujemy tylko gdy zmieniła się jego konfiguracja – restart rozłącza sterowniki PLC
if ! git -C .. diff --quiet "$before" HEAD -- deploy/mosquitto deploy/docker-compose.yml; then
  docker compose restart mosquitto >/dev/null
  echo "Broker MQTT zrestartowany (zmiana konfiguracji)."
fi
chmod +x refresh-cert.sh
if crontab -l 2>/dev/null | grep -q "docker compose restart mosquitto # wentylacja-backup"; then
  crontab -l | sed "s|cd \(.*\) && docker compose restart mosquitto # wentylacja-backup|bash \1/refresh-cert.sh # wentylacja-backup|" | crontab -
fi
docker image prune -f >/dev/null
echo -e "\033[1;32m✔ Zaktualizowano. Dane zostały bez zmian.\033[0m"
