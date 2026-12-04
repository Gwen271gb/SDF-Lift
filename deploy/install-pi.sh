#!/usr/bin/env bash
# Idempotent Raspberry Pi prep: checks Docker + Compose, creates .env with a generated JWT_SECRET.
set -euo pipefail
cd "$(dirname "$0")/.."
command -v docker >/dev/null || { echo "Docker missing. Install: curl -fsSL https://get.docker.com | sh && sudo usermod -aG docker \$USER (then log out/in)"; exit 1; }
docker compose version >/dev/null 2>&1 || { echo "Docker Compose v2 missing: sudo apt install docker-compose-plugin"; exit 1; }
command -v openssl >/dev/null || { echo "openssl missing: sudo apt install openssl"; exit 1; }
if [ -f .env ]; then
  echo ".env already exists, left untouched."
else
  cp .env.example .env
  secret="$(openssl rand -base64 48 | tr -d '\n=/+')"
  sed -i "s|^JWT_SECRET=.*|JWT_SECRET=$secret|" .env
  echo ".env created with a generated JWT_SECRET. EDIT INVITE_CODE in .env before starting."
fi
mkdir -p data backups
chmod +x deploy/backup.sh
echo "Next: nano .env  then  docker compose up -d --build"
