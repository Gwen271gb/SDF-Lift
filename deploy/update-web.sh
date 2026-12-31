#!/usr/bin/env bash
# Installs the web app (Motion-web-<tag>.zip from the latest GitHub release) into /srv/motion.
# Called by install-pi.sh and motion-update; safe to run on its own: sudo bash deploy/update-web.sh
set -euo pipefail

REPO="${MOTION_GITHUB_REPO:-Gwen271gb/SDF-Lift}"
WEB_DIR="/srv/motion"

placeholder() {
  [ -f "$WEB_DIR/index.html" ] && return 0
  mkdir -p "$WEB_DIR"
  cat > "$WEB_DIR/index.html" <<'HTML'
<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>Motion</title>
<body style="font-family:system-ui;background:#000;color:#eee;padding:2rem">
<h1>Serveur Motion en ligne ✓</h1>
<p>Saisis l'adresse de cette page dans l'app Android (Profil › Compte &amp; synchro).</p>
<p>La version web sera installée par <code>sudo motion-update</code> dès qu'une release la contient.</p>
</body>
HTML
}

json="$(curl -fsSL "https://api.github.com/repos/$REPO/releases/latest" 2>/dev/null || true)"
url="$(printf '%s' "$json" | grep -o '"browser_download_url": *"[^"]*Motion-web-[^"]*\.zip"' | head -n1 | sed 's/.*"\(https[^"]*\)"$/\1/' || true)"
if [ -z "$url" ]; then
  echo "No web bundle in the latest release yet: keeping the current page."
  placeholder
  exit 0
fi

name="${url##*/}"
if [ -f "$WEB_DIR/.release" ] && [ "$(cat "$WEB_DIR/.release")" = "$name" ]; then
  echo "Web app already up to date ($name)."
  exit 0
fi

tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
echo "Downloading $name..."
curl -fsSL "$url" -o "$tmp/web.zip"
# Defense in depth: refuse an archive with absolute paths or ".." components
# (zip slip) before extracting, even though the bundle comes from our own release.
if unzip -Z1 "$tmp/web.zip" | grep -qE '^/|(^|/)\.\.(/|$)'; then
  echo "Invalid bundle (unsafe paths)." >&2
  exit 1
fi
mkdir "$tmp/web"
unzip -q "$tmp/web.zip" -d "$tmp/web"
[ -f "$tmp/web/index.html" ] || { echo "Invalid bundle (no index.html)." >&2; exit 1; }
echo "$name" > "$tmp/web/.release"

# Swap directories so Caddy never serves a half-extracted app.
rm -rf "$WEB_DIR.new" "$WEB_DIR.old"
mv "$tmp/web" "$WEB_DIR.new"
chmod -R a+rX "$WEB_DIR.new"
[ -d "$WEB_DIR" ] && mv "$WEB_DIR" "$WEB_DIR.old"
mv "$WEB_DIR.new" "$WEB_DIR"
rm -rf "$WEB_DIR.old"
echo "Web app installed: $name"
