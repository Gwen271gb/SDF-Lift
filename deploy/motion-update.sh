#!/usr/bin/env bash
# Updates the Motion server: backup, latest code, rebuild/restart the API, latest web app.
# Installed as /usr/local/bin/motion-update by install-pi.sh. Usage: sudo motion-update
# Also the way to apply a .env change (e.g. a new SERVER_KEY, which signs everybody out).
set -euo pipefail

DIR="/opt/motion"
BRANCH="${MOTION_BRANCH:-main}"

[ "$(id -u)" -eq 0 ] || { echo "Utilise : sudo motion-update" >&2; exit 1; }
cd "$DIR"

echo "==> Sauvegarde de la base"
bash deploy/backup.sh || echo "   (sauvegarde ignorée : l'API ne tourne pas)"

echo "==> Code"
git fetch -q --depth 1 origin "$BRANCH"
git reset -q --hard FETCH_HEAD
git log -1 --format='   %h %s'
chown -R 10001:10001 data

echo "==> API"
docker compose up -d --build --remove-orphans
ok=""
for _ in $(seq 1 60); do
  if curl -fsS "http://127.0.0.1:8000/api/health" >/dev/null 2>&1; then ok=1; break; fi
  sleep 2
done
if [ -z "$ok" ]; then
  docker compose logs --tail 40 api || true
  echo "xx L'API ne répond pas (logs ci-dessus)." >&2
  exit 1
fi

echo "==> Version web"
bash deploy/update-web.sh || echo "   (version web non mise à jour)"

docker image prune -f >/dev/null 2>&1 || true
echo "✓ Motion est à jour."
