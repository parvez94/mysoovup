#!/usr/bin/env bash
# Deploy the latest code from GitHub. Run as your normal user (no sudo):
#
#   cd /var/www/mysoovup && bash deploy/update.sh
#
# Visitors keep using the site while this runs; the API restarts in about a second at the end.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

step() { printf '\n\033[1;35m▸ %s\033[0m\n' "$*"; }

step "Getting the latest code"
before="$(git rev-parse --short HEAD)"
git pull --ff-only
after="$(git rev-parse --short HEAD)"
if [[ "$before" == "$after" ]]; then
  echo "  Already up to date ($after). Rebuilding anyway."
else
  git --no-pager log --oneline "$before..$after"
fi

step "Installing and building"
npm ci --no-audit --no-fund
npm rebuild ffmpeg-static esbuild >/dev/null 2>&1 || true
npm run build

step "Updating database indexes"
npm run seed

step "Restarting the API"
pm2 reload deploy/ecosystem.config.cjs --update-env
pm2 save >/dev/null

sleep 2
if curl -fsS http://127.0.0.1:"$(grep -E '^PORT=' server/.env | cut -d= -f2 | tr -d '[:space:]')"/api/health >/dev/null; then
  printf '\n\033[32m✓ Live: %s\033[0m\n' "$after"
else
  echo "The API didn't answer its health check. See: pm2 logs mysoovup-api --lines 50"
  exit 1
fi
