#!/usr/bin/env bash
# Builds the Paus image on this computer, copies it to the VPS over SSH and restarts it.
# Usage:  DEPLOY_HOST=deploy@<server-ip> bash deploy/deploy.sh
# The server's /srv/paus/.env (secrets) is never touched by this script.
set -euo pipefail

HOST="${DEPLOY_HOST:?set DEPLOY_HOST, e.g. DEPLOY_HOST=deploy@<server-ip>}"
DIR="${PAUS_DIR:-/srv/paus}"
cd "$(dirname "$0")/.."

echo "==> Building the image (linux/amd64)"
docker build --platform linux/amd64 -t paus-app:local .

echo "==> Copying the image to $HOST (a few hundred MB, compressed)"
docker save paus-app:local | gzip | ssh "$HOST" 'gunzip | docker load'

echo "==> Copying docker-compose.yml"
scp deploy/docker-compose.yml "$HOST:$DIR/docker-compose.yml"

echo "==> Starting (database migrations run automatically)"
ssh "$HOST" "cd '$DIR' && docker compose up -d --wait --wait-timeout 120 && docker image prune -f >/dev/null"

echo "==> Done. Logs: ssh $HOST 'cd $DIR && docker compose logs -f'"
