#!/usr/bin/env bash
# Motion server installer for Raspberry Pi OS 64-bit (works on any Debian/Ubuntu, arm64 or amd64).
#
#   curl -fsSL https://raw.githubusercontent.com/Gwen271gb/SDF-Lift/main/deploy/install-pi.sh | sudo bash
#
# Installs Docker + Caddy if missing, the code in /opt/motion, the API (Docker, 127.0.0.1:8000),
# the web app in /srv/motion, the Caddy site (port 8080), a nightly backup and `motion-update`.
# Safe to re-run: .env, the database and your Caddy edits are kept.
# Options (env): MOTION_SERVER_KEY=<key> to skip the prompt, MOTION_BRANCH=main.
set -euo pipefail

REPO_URL="${MOTION_REPO:-https://github.com/Gwen271gb/SDF-Lift.git}"
BRANCH="${MOTION_BRANCH:-main}"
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
  git -C "$DIR" fetch -q --depth 1 origin "$BRANCH"
  git -C "$DIR" reset -q --hard FETCH_HEAD
elif [ -e "$DIR" ] && [ -n "$(ls -A "$DIR" 2>/dev/null)" ]; then
  die "$DIR existe déjà et n'est pas une installation Motion."
else
  git clone -q --depth 1 --branch "$BRANCH" "$REPO_URL" "$DIR"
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
      if [ -z "$key" ] || [[ "$key" =~ ^[A-Za-z0-9._@%+:,!-]{6,128}$ ]]; then break; fi
      echo "  6 caractères minimum, sans espace ni guillemet ni # ni \$." >/dev/tty
    done
  fi
  if [ -z "$key" ]; then
    key="$(openssl rand -base64 24 | tr -d '\n=/+' | cut -c1-20)"
  fi
  [[ "$key" =~ ^[A-Za-z0-9._@%+:,!-]{6,128}$ ]] || die "Clé invalide (6 caractères min., sans espace, guillemet, # ni \$)."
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

say "Site Caddy (port $HTTP_PORT)"
install -d /etc/caddy/conf.d
if [ -f /etc/caddy/conf.d/motion.caddy ]; then
  echo "/etc/caddy/conf.d/motion.caddy existe déjà : conservé."
else
  install -m 0644 deploy/motion.caddy /etc/caddy/conf.d/motion.caddy
fi
[ -f /etc/caddy/Caddyfile ] || touch /etc/caddy/Caddyfile
if ! grep -qE '^[[:space:]]*import[[:space:]]+/etc/caddy/conf\.d/' /etc/caddy/Caddyfile; then
  # Appended (not prepended): a global options block, if any, must stay first in the file.
  cp /etc/caddy/Caddyfile "/etc/caddy/Caddyfile.bak-$(date +%Y%m%d%H%M%S)"
  printf '\n# Motion (and any other site dropped in conf.d)\nimport /etc/caddy/conf.d/*.caddy\n' >> /etc/caddy/Caddyfile
fi
caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile >/dev/null 2>&1 \
  || { caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile || true; die "Config Caddy invalide (voir ci-dessus)."; }
systemctl enable caddy >/dev/null 2>&1 || true
systemctl reload caddy 2>/dev/null || systemctl restart caddy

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

if curl -fsS "http://127.0.0.1:$HTTP_PORT/api/health" >/dev/null 2>&1; then
  via_caddy="OK"
else
  via_caddy="ne répond pas (sudo journalctl -u caddy -n 50)"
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
