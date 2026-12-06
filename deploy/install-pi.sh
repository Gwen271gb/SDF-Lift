#!/usr/bin/env bash
# Motion server installer for Raspberry Pi OS 64-bit (works on any Debian/Ubuntu, arm64 or amd64).
#
#   curl -fsSL https://raw.githubusercontent.com/Gwen271gb/SDF-Lift/main/deploy/install-pi.sh | sudo bash
#
# Installs Docker + Caddy if missing, the code in /opt/motion, the API (Docker, 127.0.0.1:8000),
# the web app in /srv/motion, the Caddy site (port 8080), a nightly backup and `motion-update`.
# Safe to re-run: .env, the database and your Caddy edits are kept.
# The code is the latest *published* release (drafts and unreleased commits are never installed).
# Options (env): MOTION_SERVER_KEY=<key> to skip the prompt, MOTION_BRANCH=<branch> to install a
# branch instead of the latest release (testing only).
set -euo pipefail

REPO_URL="${MOTION_REPO:-https://github.com/Gwen271gb/SDF-Lift.git}"
GITHUB_REPO="${MOTION_GITHUB_REPO:-Gwen271gb/SDF-Lift}"
BRANCH="${MOTION_BRANCH:-}"
DIR="/opt/motion"
HTTP_PORT=8080

say()  { printf '\n\033[1;32m==> %s\033[0m\n' "$*"; }
warn() { printf '\033[1;33m!!  %s\033[0m\n' "$*"; }
die()  { printf '\033[1;31mxx  %s\033[0m\n' "$*" >&2; exit 1; }

[ "$(id -u)" -eq 0 ] || die "Lance ce script avec sudo (… | sudo bash)."
case "$(uname -m)" in
  aarch64|arm64|x86_64) ;;
  *) die "Architecture $(uname -m) non supportée : installe Raspberry Pi OS 64 bits." ;;
esac
command -v apt-get >/dev/null || die "apt-get introuvable : Raspberry Pi OS / Debian requis."

say "Paquets de base"
apt-get update -qq
DEBIAN_FRONTEND=noninteractive apt-get install -y -qq git curl openssl ca-certificates unzip gnupg >/dev/null

say "Docker"
if ! command -v docker >/dev/null; then
  curl -fsSL https://get.docker.com | sh
fi
if ! docker compose version >/dev/null 2>&1; then
  DEBIAN_FRONTEND=noninteractive apt-get install -y -qq docker-compose-plugin >/dev/null
fi
systemctl enable --now docker >/dev/null 2>&1 || true
if [ -n "${SUDO_USER:-}" ] && [ "$SUDO_USER" != "root" ] && ! id -nG "$SUDO_USER" | grep -qw docker; then
  usermod -aG docker "$SUDO_USER"
fi
docker compose version

say "Caddy"
if ! command -v caddy >/dev/null; then
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' \
    | gpg --dearmor --yes -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' \
    > /etc/apt/sources.list.d/caddy-stable.list
  chmod o+r /usr/share/keyrings/caddy-stable-archive-keyring.gpg /etc/apt/sources.list.d/caddy-stable.list
  apt-get update -qq
  DEBIAN_FRONTEND=noninteractive apt-get install -y -qq caddy >/dev/null
fi
caddy version

say "Code de Motion ($DIR)"
if [ -d "$DIR/.git" ]; then
  # Already installed: same rules as motion-update (latest release, never an older version).
  MOTION_BRANCH="$BRANCH" MOTION_GITHUB_REPO="$GITHUB_REPO" bash "$DIR/deploy/motion-update.sh" --code-only
elif [ -e "$DIR" ] && [ -n "$(ls -A "$DIR" 2>/dev/null)" ]; then
  die "$DIR existe déjà et n'est pas une installation Motion."
else
  ref="$BRANCH"
  if [ -z "$ref" ]; then
    ref="$(curl -fsSL --max-time 15 "https://api.github.com/repos/$GITHUB_REPO/releases/latest" 2>/dev/null \
      | grep -o '"tag_name": *"[^"]*"' | head -n1 | sed 's/.*"\([^"]*\)"$/\1/' \
      | grep -E '^v[0-9]+\.[0-9]+\.[0-9]+$' || true)"
    [ -n "$ref" ] || die "Dernière version publiée introuvable sur GitHub : réessaie dans quelques minutes."
  fi
  echo "Version : $ref"
  git clone -q --depth 1 --branch "$ref" "$REPO_URL" "$DIR"
fi
cd "$DIR"
git log -1 --format='%h %s'

say "Configuration (.env)"
if [ -f .env ]; then
  echo ".env existe déjà : conservé."
else
  key="${MOTION_SERVER_KEY:-}"
  if [ -z "$key" ] && { : </dev/tty; } 2>/dev/null; then
    while :; do
      printf 'Clé secrète du serveur (à donner à tes amis ; Entrée = en générer une) : ' >/dev/tty
      IFS= read -r key </dev/tty || key=""
      if [ -z "$key" ] || [[ "$key" =~ ^[A-Za-z0-9._@%+:,!-]{16,128}$ ]]; then break; fi
      echo "  16 caractères minimum, sans espace ni guillemet ni # ni \$." >/dev/tty
    done
  fi
  if [ -z "$key" ]; then
    key="$(openssl rand -base64 24 | tr -d '\n=/+' | cut -c1-20)"
  fi
  [[ "$key" =~ ^[A-Za-z0-9._@%+:,!-]{16,128}$ ]] || die "Clé invalide (16 caractères min., sans espace, guillemet, # ni \$)."
  case "$(printf '%s' "$key" | tr '[:upper:]' '[:lower:]')" in
    change-me|changeme) die "Choisis une autre clé que change-me." ;;
  esac
  secret="$(openssl rand -base64 48 | tr -d '\n=/+')"
  (
    umask 077
    cat > .env <<EOF
# Motion server settings (see .env.example). Apply changes: sudo motion-update
JWT_SECRET=$secret
# Changing SERVER_KEY signs everybody out.
SERVER_KEY=$key
CORS_ORIGINS=https://localhost
EOF
  )
  echo ".env créé."
fi

# The API container runs as uid 10001 and must own its data directory.
install -d -m 0750 data backups
chown -R 10001:10001 data

say "API (premier lancement : compilation de l'image, quelques minutes)"
docker compose up -d --build --remove-orphans
ok=""
for _ in $(seq 1 60); do
  if curl -fsS "http://127.0.0.1:8000/api/health" >/dev/null 2>&1; then ok=1; break; fi
  sleep 2
done
if [ -z "$ok" ]; then
  docker compose logs --tail 40 api || true
  die "L'API ne répond pas (logs ci-dessus)."
fi
echo "API OK."

say "Version web (/srv/motion)"
bash deploy/update-web.sh || warn "Version web non installée (réessaie plus tard : sudo motion-update)."

say "Site Caddy"
SITE=/etc/caddy/conf.d/motion.caddy
install -d /etc/caddy/conf.d
# True when another program than Caddy already listens on the port.
port_taken() {
  local out
  out="$(ss -tlnpH "( sport = :$1 )" 2>/dev/null || true)"
  [ -n "$out" ] && ! printf '%s' "$out" | grep -q '"caddy"'
}
current_port=""
if [ -f "$SITE" ]; then
  current_port="$(grep -oE '^:[0-9]+[[:space:]]*\{' "$SITE" | head -n1 | tr -dc '0-9' || true)"
fi
HTTP_PORT="${MOTION_HTTP_PORT:-${current_port:-$HTTP_PORT}}"
while port_taken "$HTTP_PORT"; do
  warn "Le port $HTTP_PORT est déjà utilisé par un autre programme."
  HTTP_PORT=$((HTTP_PORT + 1))
  [ "$HTTP_PORT" -le 8099 ] || die "Aucun port libre entre 8080 et 8099 (MOTION_HTTP_PORT=<port> pour en imposer un)."
done
if [ ! -f "$SITE" ]; then
  sed "s/^:8080[[:space:]]*{/:$HTTP_PORT {/" deploy/motion.caddy > "$SITE"
  chmod 0644 "$SITE"
elif [ -n "$current_port" ] && [ "$current_port" != "$HTTP_PORT" ]; then
  sed -i "s/^:$current_port[[:space:]]*{/:$HTTP_PORT {/" "$SITE"
  echo "Port de Motion changé : $current_port -> $HTTP_PORT."
else
  echo "$SITE existe déjà : conservé."
fi
echo "Port HTTP de Motion : $HTTP_PORT"
[ -f /etc/caddy/Caddyfile ] || touch /etc/caddy/Caddyfile
if ! grep -qE '^[[:space:]]*import[[:space:]]+/etc/caddy/conf\.d/' /etc/caddy/Caddyfile; then
  # Appended (not prepended): a global options block, if any, must stay first in the file.
  cp /etc/caddy/Caddyfile "/etc/caddy/Caddyfile.bak-$(date +%Y%m%d%H%M%S)"
  printf '\n# Motion (and any other site dropped in conf.d)\nimport /etc/caddy/conf.d/*.caddy\n' >> /etc/caddy/Caddyfile
fi
caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile >/dev/null 2>&1 \
  || { caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile || true; die "Config Caddy invalide (voir ci-dessus)."; }
systemctl enable caddy >/dev/null 2>&1 || true
if systemctl is-active --quiet caddy; then
  systemctl reload caddy || systemctl restart caddy
else
  systemctl restart caddy || true
fi
sleep 2
if ! systemctl is-active --quiet caddy; then
  journalctl -u caddy -n 15 --no-pager | grep -iE 'error|address already' || true
  die "Caddy n'a pas démarré (détails ci-dessus)."
fi

say "Sauvegarde quotidienne + commande motion-update"
cat > /etc/cron.d/motion-backup <<EOF
PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin
30 3 * * * root bash $DIR/deploy/backup.sh >> $DIR/backups/backup.log 2>&1
EOF
chmod 0644 /etc/cron.d/motion-backup
cat > /usr/local/bin/motion-update <<EOF
#!/bin/sh
exec bash $DIR/deploy/motion-update.sh "\$@"
EOF
chmod 0755 /usr/local/bin/motion-update

via_caddy=""
for _ in $(seq 1 10); do
  if curl -fsS "http://127.0.0.1:$HTTP_PORT/api/health" >/dev/null 2>&1; then via_caddy="OK"; break; fi
  sleep 1
done
if [ -z "$via_caddy" ]; then
  code="$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$HTTP_PORT/api/health" 2>/dev/null || true)"
  via_caddy="ne répond pas (HTTP ${code:-000} ; sudo journalctl -u caddy -n 50)"
fi
ip="$(hostname -I 2>/dev/null | awk '{print $1}')"
key_now="$(grep -E '^(SERVER_KEY|INVITE_CODE)=' .env | head -n1 | cut -d= -f2-)"

printf '\n\033[1;32m✓ Motion est installé.\033[0m\n'
echo "  Adresse à saisir dans l'app : http://${ip:-IP_DU_PI}:$HTTP_PORT"
echo "  Clé du serveur              : $key_now"
echo "  Caddy -> API                : $via_caddy"
echo "  Mettre à jour               : sudo motion-update"
echo "  Logs                        : cd $DIR && docker compose logs -f"
echo "  HTTPS / domaine             : sudo nano /etc/caddy/conf.d/motion.caddy (voir DEPLOY.md)"
if [ -n "${SUDO_USER:-}" ] && [ "$SUDO_USER" != "root" ]; then
  echo "  (Reconnecte-toi en SSH pour utiliser docker sans sudo.)"
fi
