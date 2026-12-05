#!/usr/bin/env bash
# Serves Motion over HTTPS on your domain with an automatic Let's Encrypt certificate (Caddy).
#
#   sudo bash /opt/motion/deploy/enable-https.sh lift.example.com
#
# Before: a DNS A record lift.example.com -> your public IP, and ports 80 + 443 of your router
# forwarded to the Pi. The local http://<pi-ip>:<port> address keeps working.
set -euo pipefail

SITE=/etc/caddy/conf.d/motion.caddy
domain="${1:-}"

say()  { printf '\n\033[1;32m==> %s\033[0m\n' "$*"; }
warn() { printf '\033[1;33m!!  %s\033[0m\n' "$*"; }
die()  { printf '\033[1;31mxx  %s\033[0m\n' "$*" >&2; exit 1; }

[ "$(id -u)" -eq 0 ] || die "Lance-le avec sudo."
[ -n "$domain" ] || die "Usage : sudo bash $0 lift.mondomaine.fr"
domain="$(printf '%s' "$domain" | tr '[:upper:]' '[:lower:]' | sed -E 's#^https?://##; s#/.*$##')"
[[ "$domain" =~ ^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$ ]] || die "Nom de domaine invalide : $domain"
[ -f "$SITE" ] || die "$SITE introuvable : lance d'abord deploy/install-pi.sh."

say "Vérifications"
public_ip="$(curl -fsS --max-time 8 https://api.ipify.org 2>/dev/null || true)"
dns_ips="$(getent ahostsv4 "$domain" 2>/dev/null | awk '{print $1}' | sort -u | tr '\n' ' ' || true)"
echo "IP publique de la box : ${public_ip:-inconnue}"
echo "DNS de $domain        : ${dns_ips:-aucune}"
if [ -z "$dns_ips" ]; then
  die "$domain ne résout vers aucune IP : crée l'enregistrement DNS A vers ${public_ip:-ton IP publique} puis relance."
elif [ -n "$public_ip" ] && ! printf '%s' "$dns_ips" | grep -qw "$public_ip"; then
  warn "$domain ne pointe pas vers ton IP publique ($public_ip). Le certificat échouera si le DNS est faux."
fi
for port in 80 443; do
  if ss -tlnpH "( sport = :$port )" 2>/dev/null | grep -v '"caddy"' | grep -q .; then
    die "Le port $port du Pi est déjà utilisé par un autre programme : $(ss -tlnpH "( sport = :$port )" | head -n1)"
  fi
done

say "Site HTTPS $domain"
if grep -qE "^${domain//./\\.}[[:space:]]*\{" "$SITE"; then
  echo "Déjà configuré dans $SITE."
else
  cp "$SITE" "$SITE.bak-$(date +%Y%m%d%H%M%S)"
  cat >> "$SITE" <<EOF

# HTTPS (added by enable-https.sh)
$domain {
	import motion_app
	header Strict-Transport-Security "max-age=31536000"
}
EOF
fi
caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile >/dev/null 2>&1 \
  || { caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile || true; die "Config Caddy invalide."; }
systemctl reload caddy || systemctl restart caddy

say "Obtention du certificat (jusqu'à 2 minutes)"
ok=""
for _ in $(seq 1 40); do
  # Tested through the Pi itself: many routers do not loop back to their own public IP.
  if curl -fsS --max-time 5 --resolve "$domain:443:127.0.0.1" "https://$domain/api/health" >/dev/null 2>&1; then
    ok=1
    break
  fi
  sleep 3
done
if [ -z "$ok" ]; then
  journalctl -u caddy --since "-3 min" --no-pager | grep -iE '"level":"error"|challenge|acme' | tail -n 8 || true
  die "Pas de certificat. Vérifie que les ports 80 et 443 de la box redirigent vers ce Pi et que le DNS est bon."
fi

printf '\n\033[1;32m✓ HTTPS actif : https://%s\033[0m\n' "$domain"
echo "  Adresse à saisir dans l'app : https://$domain (ou juste $domain)"
echo "  Le certificat se renouvelle tout seul."
