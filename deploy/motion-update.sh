#!/usr/bin/env bash
# Updates the Motion server: backup, latest published release, rebuild/restart the API, web app.
# Installed as /usr/local/bin/motion-update by install-pi.sh. Usage: sudo motion-update
# Also the way to apply a .env change (e.g. a new SERVER_KEY, which signs everybody out).
#
# The code comes from the latest *published* GitHub release (drafts and unreleased commits on
# main are never deployed), like the web app. It never goes back to an older version.
# MOTION_BRANCH=<branch> follows a branch instead (testing only).
# --code-only: only updates the code (used by install-pi.sh on an existing install).
set -euo pipefail

DIR="/opt/motion"
REPO="${MOTION_GITHUB_REPO:-Gwen271gb/SDF-Lift}"
BRANCH="${MOTION_BRANCH:-}"

# Prints the tag of the latest published release (vX.Y.Z), nothing if unknown.
latest_release_tag() {
  curl -fsSL --max-time 15 "https://api.github.com/repos/$REPO/releases/latest" 2>/dev/null \
    | grep -o '"tag_name": *"[^"]*"' | head -n1 | sed 's/.*"\([^"]*\)"$/\1/' \
    | grep -E '^v[0-9]+\.[0-9]+\.[0-9]+$' || true
}

# Version of the checked-out code (frontend/package.json), e.g. 0.3.2.
current_version() {
  grep -m1 '"version"' frontend/package.json 2>/dev/null | sed -E 's/.*"([0-9]+\.[0-9]+\.[0-9]+)".*/\1/'
}

# True when version $1 is strictly older than $2.
version_lt() {
  [ "$1" != "$2" ] && [ "$(printf '%s\n%s\n' "$1" "$2" | sort -V | head -n1)" = "$1" ]
}

update_code() {
  if [ -n "$BRANCH" ]; then
    echo "   Branche $BRANCH (MOTION_BRANCH)"
    git fetch -q --depth 1 origin "$BRANCH"
    git reset -q --hard FETCH_HEAD
    return
  fi
  local tag current target
  tag="$(latest_release_tag)"
  if [ -z "$tag" ]; then
    echo "   Dernière version publiée introuvable (GitHub injoignable ?) : code inchangé."
    return
  fi
  current="$(current_version)"
  target="${tag#v}"
  if [ -n "$current" ] && { [ "$current" = "$target" ] || version_lt "$target" "$current"; }; then
    echo "   Déjà à jour : $current (dernière version publiée : $target)."
    return
  fi
  echo "   ${current:-?} -> $target"
  git fetch -q --depth 1 origin tag "$tag"
  git reset -q --hard "$tag"
}

# Everything runs from this function: bash has read it whole before `git reset` replaces
# this very file, so the update cannot be cut in the middle.
main() {
  [ "$(id -u)" -eq 0 ] || { echo "Utilise : sudo motion-update" >&2; exit 1; }
  cd "$DIR"
  if [ "${1:-}" = "--code-only" ]; then
    update_code
    return
  fi

  echo "==> Sauvegarde de la base"
  bash deploy/backup.sh || echo "   (sauvegarde ignorée : l'API ne tourne pas)"

  echo "==> Code"
  update_code
  git log -1 --format='   %h %s'
  chown -R 10001:10001 data

  echo "==> API"
  docker compose up -d --build --remove-orphans
  local ok=""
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
}

main "$@"
