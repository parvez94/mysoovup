#!/usr/bin/env bash
# One-time setup of mysoovup on an Ubuntu server that may already host other sites.
#
#   cd /var/www/mysoovup
#   sudo bash deploy/setup.sh mysoovup.com you@example.com
#
# Safe to run again: every step checks what is already there.
set -euo pipefail

DOMAIN="${1:-}"
EMAIL="${2:-}"
if [[ -z "$DOMAIN" || -z "$EMAIL" ]]; then
  echo "Usage: sudo bash deploy/setup.sh <domain> <email for SSL notices>"
  exit 1
fi
if [[ $EUID -ne 0 || -z "${SUDO_USER:-}" || "$SUDO_USER" == "root" ]]; then
  echo "Run this with sudo from your normal user (not as root directly), e.g.: sudo bash deploy/setup.sh $DOMAIN $EMAIL"
  exit 1
fi

APP_USER="$SUDO_USER"
APP_HOME="$(getent passwd "$APP_USER" | cut -d: -f6)"
APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
STORAGE_DIR="/var/lib/mysoovup/storage"
ENV_FILE="$APP_DIR/server/.env"
NGINX_SITE="/etc/nginx/sites-available/mysoovup.conf"

step() { printf '\n\033[1;35m▸ %s\033[0m\n' "$*"; }
ok() { printf '  \033[32m✓\033[0m %s\n' "$*"; }
warn() { printf '  \033[33m!\033[0m %s\n' "$*"; }
as_user() { sudo -u "$APP_USER" -H bash -lc "cd '$APP_DIR' && $*"; }

step "Checking the server"
echo "  App folder: $APP_DIR   (runs as: $APP_USER)"
apt-get update -qq
for pkg in nginx certbot python3-certbot-nginx git curl; do
  if dpkg -s "$pkg" >/dev/null 2>&1; then ok "$pkg installed"; else apt-get install -y -qq "$pkg" >/dev/null && ok "$pkg installed now"; fi
done

NODE_MAJOR="$(as_user 'node -p "process.versions.node.split(\".\")[0]"' 2>/dev/null || echo 0)"
if (( NODE_MAJOR >= 20 )); then
  ok "Node.js $(as_user 'node -v') already installed"
else
  warn "Node.js 20+ not found, installing Node.js 22 LTS"
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash - >/dev/null
  apt-get install -y -qq nodejs >/dev/null
  ok "Node.js $(node -v) installed"
fi
if ! command -v pm2 >/dev/null; then npm install -g pm2 >/dev/null && ok "PM2 installed"; else ok "PM2 $(pm2 -v) installed"; fi

step "App settings (server/.env)"
if [[ -f "$ENV_FILE" ]]; then
  ok "server/.env already exists, keeping it"
else
  echo "  Paste your MongoDB connection string (the long mongodb://... one from your Mac's server/.env)."
  read -r -s -p "  MONGODB_URI: " MONGO_URI; echo
  [[ "$MONGO_URI" == mongodb* ]] || { echo "  That doesn't look like a MongoDB connection string."; exit 1; }
  gen() { node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"; }
  cat >"$ENV_FILE" <<EOF
NODE_ENV=production
PORT=4100
MONGODB_URI=$MONGO_URI
JWT_ACCESS_SECRET=$(gen)
JWT_REFRESH_SECRET=$(gen)
CLIENT_URL=https://$DOMAIN
STORAGE_DIR=$STORAGE_DIR
MAX_AUDIO_MB=1024
FFMPEG_THREADS=2
# AI-music scan: add your Sightengine keys, then: pm2 restart mysoovup-api
SIGHTENGINE_API_USER=
SIGHTENGINE_API_SECRET=
AI_SCORE_BLOCK=0.85
AI_SCORE_REVIEW=0.5
EOF
  chown "$APP_USER": "$ENV_FILE"
  chmod 600 "$ENV_FILE"
  ok "Created server/.env with new login secrets"
fi
PORT="$(grep -E '^PORT=' "$ENV_FILE" | cut -d= -f2 | tr -d '[:space:]')"; PORT="${PORT:-4100}"
STORAGE_DIR="$(grep -E '^STORAGE_DIR=' "$ENV_FILE" | cut -d= -f2- | tr -d '[:space:]')"; STORAGE_DIR="${STORAGE_DIR:-/var/lib/mysoovup/storage}"
if ss -ltn "( sport = :$PORT )" | grep -q LISTEN && ! as_user "pm2 describe mysoovup-api" >/dev/null 2>&1; then
  echo "  Port $PORT is already used by another app on this server. Change PORT in server/.env and run this again."
  exit 1
fi

step "Media storage"
mkdir -p "$STORAGE_DIR"/{originals,stream,previews,images,tmp}
chown -R "$APP_USER": "$(dirname "$STORAGE_DIR")"
chmod 755 "$(dirname "$STORAGE_DIR")" "$STORAGE_DIR" "$STORAGE_DIR"/{stream,previews,images}
chmod 700 "$STORAGE_DIR"/{originals,tmp}
ok "$STORAGE_DIR  ($(df -h "$STORAGE_DIR" | awk 'NR==2 {print $4}') free on this disk)"

step "Installing and building (takes a few minutes)"
as_user "npm ci --no-audit --no-fund"
# npm 11+ blocks install scripts by default; the bundled ffmpeg needs its download step.
as_user "npm rebuild ffmpeg-static esbuild >/dev/null 2>&1 || true"
as_user "npm run build"
ok "Built API and web app"

step "Preparing the database (indexes, genres, home rows)"
as_user "npm run seed"

step "Starting the API with PM2"
if as_user "pm2 describe mysoovup-api" >/dev/null 2>&1; then
  as_user "pm2 reload deploy/ecosystem.config.cjs --update-env"
else
  as_user "pm2 start deploy/ecosystem.config.cjs"
fi
as_user "pm2 save" >/dev/null
env PATH="$PATH" pm2 startup systemd -u "$APP_USER" --hp "$APP_HOME" >/dev/null
ok "API running on 127.0.0.1:$PORT and set to start on boot"

step "Nginx site for $DOMAIN"
sed -e "s#__DOMAIN__#$DOMAIN#g" -e "s#__APP_DIR__#$APP_DIR#g" -e "s#__STORAGE_DIR__#$STORAGE_DIR#g" -e "s#__PORT__#$PORT#g" \
  "$APP_DIR/deploy/nginx.conf.template" >"$NGINX_SITE"
ln -sf "$NGINX_SITE" /etc/nginx/sites-enabled/mysoovup.conf
nginx -t
systemctl reload nginx
ok "Nginx serving $DOMAIN (other sites untouched)"

step "SSL certificate"
SERVER_IP="$(curl -fsS4 https://api.ipify.org || hostname -I | awk '{print $1}')"
DNS_IP="$(getent ahostsv4 "$DOMAIN" | awk 'NR==1 {print $1}' || true)"
if [[ "$DNS_IP" == "$SERVER_IP" ]]; then
  certbot --nginx -d "$DOMAIN" -d "www.$DOMAIN" --redirect --agree-tos -m "$EMAIL" --non-interactive
  ok "HTTPS is on, and certificates renew automatically"
else
  warn "$DOMAIN points to ${DNS_IP:-nothing yet}, but this server is $SERVER_IP."
  warn "Point the DNS A records for $DOMAIN and www.$DOMAIN to $SERVER_IP, wait a few minutes, then run this script again."
fi

step "Done"
echo "  Site:        https://$DOMAIN"
echo "  Server IP:   $SERVER_IP   (add this to MongoDB Atlas → Network Access)"
echo "  Logs:        pm2 logs mysoovup-api"
echo "  Updates:     bash deploy/update.sh"
