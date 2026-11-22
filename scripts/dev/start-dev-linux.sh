#!/usr/bin/env bash
# Sade: Uygulamayı Linux'ta geliştirme modunda başlatır; kod değişince sayfa yenilenir.
# Teknik: Kökü scripts/dev dizininden uygulama köküne çevirir; RUN_DIR altında PID/log tutar; npm ci → migrate deploy → npm run dev sırasını izler, derleme yapmaz.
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

echo "neredeO geliştirme modunda başlatılıyor..."
nohup npm run dev >> "$LOG_FILE" 2>&1 &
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
