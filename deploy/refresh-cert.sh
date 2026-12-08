#!/usr/bin/env bash
# Przeładowuje certyfikat TLS brokera BEZ restartu (sterowniki zostają połączone). Uruchamiane z crona.
set -euo pipefail
cd "$(dirname "$0")"
docker compose exec -T mosquitto sh -c '
  D=$(ls -d /caddy/caddy/certificates/*/$DOMAIN | head -1)
  if ! cmp -s "$D/$DOMAIN.crt" /mosquitto/certs/server.crt; then
    cp "$D/$DOMAIN.crt" /mosquitto/certs/server.crt && cp "$D/$DOMAIN.key" /mosquitto/certs/server.key
    chown mosquitto:mosquitto /mosquitto/certs/* && chmod 600 /mosquitto/certs/server.key
    kill -HUP 1 && echo "certyfikat przeladowany"
  fi'
