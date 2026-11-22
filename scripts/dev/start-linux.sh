#!/usr/bin/env bash
# Sade: Uygulamayı Linux'ta production modunda başlatır; eksikse bağımlılıkları kurar, migration ve gerekirse derlemeyi yapar.
# Teknik: Kökü scripts/dev dizininden uygulama köküne çevirir; RUN_DIR altında PID/log tutar; npm ci → migrate deploy → (.next/BUILD_ID yoksa build) → npm run start sırasını izler, 30 saniye curl ile sunucuyu bekler.
set -euo pipefail
cd "$(dirname "$0")/../.."

RUN_DIR="scripts/dev/.run"
PID_FILE="$RUN_DIR/neredeo.pid"
LOG_FILE="$RUN_DIR/neredeo.log"
mkdir -p "$RUN_DIR"

if [ -f "$PID_FILE" ] && kill -0 "$(cat "$PID_FILE")" 2>/dev/null; then
  echo "Uygulama zaten çalışıyor (PID: $(cat "$PID_FILE"))."
  xdg-open "http://localhost:3000" >/dev/null 2>&1 || true
  exit 0
fi

if [ ! -d node_modules ]; then
  echo "Bağımlılıklar kuruluyor..."
  if [ -f package-lock.json ]; then
    npm ci
  else
    npm install
  fi
fi

echo "Migration uygulanıyor..."
npx prisma migrate deploy

if [ ! -f .next/BUILD_ID ]; then
  echo "Derleme yapılıyor..."
  npm run build
fi

echo "neredeO başlatılıyor..."
nohup npm run start >> "$LOG_FILE" 2>&1 &
PID=$!
echo "$PID" > "$PID_FILE"

for _ in {1..30}; do
  if curl -s "http://localhost:3000" >/dev/null 2>&1; then
    break
  fi
  sleep 1
done

echo "Uygulama açıldı: http://localhost:3000"
echo "Günlük: $LOG_FILE"
xdg-open "http://localhost:3000" >/dev/null 2>&1 || echo "Tarayıcı otomatik açılamadı, adresi manuel açın: http://localhost:3000"
