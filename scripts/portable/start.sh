#!/usr/bin/env bash
# Sade: Linux portable paketini başlatır; kendi Node'unu kullanır, veriyi paket içinde tutar.
# Teknik: Paket kökünde runtime/node/bin/node ve app/server.js çalıştırılır; veri data/db, yüklemeler data/uploads, log data/logs, PID data/run/neredeo.pid altındadır; şema prisma/migrations ile migrate deploy uygulanır; davranış v1 ile aynıdır.
set -euo pipefail

# NeredeO Linux Portable - start.sh
# Çalışma dizini neresi olursa olsun script konumuna göre <ROOT>/bin/start.sh olarak çalışır.

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"

NODE_BIN="${ROOT}/runtime/node/bin/node"
NPX_BIN="${ROOT}/runtime/node/bin/npx"
APP_DIR="${ROOT}/app"
SERVER_JS="${APP_DIR}/server.js"
PRISMA_DIR="${ROOT}/prisma"
SCHEMA_PATH="${PRISMA_DIR}/schema.prisma"
MIGRATIONS_DIR="${PRISMA_DIR}/migrations"

DATA_DIR="${ROOT}/data"
DB_DIR="${DATA_DIR}/db"
UPLOADS_DIR="${DATA_DIR}/uploads"
LOG_DIR="${DATA_DIR}/logs"
RUN_DIR="${DATA_DIR}/run"

LOG_FILE="${LOG_DIR}/neredeo.log"
PID_FILE="${RUN_DIR}/neredeo.pid"

# Not: bazı ortamlarda HOSTNAME shell değişkeni sistem adını içerir; varsayılan bağlama adresi 127.0.0.1 olmalı.
BIND_HOST="${BIND_HOST:-127.0.0.1}"
HOSTNAME="${BIND_HOST}"
PORT="${PORT:-3000}"

fail() {
  echo "[HATA] $*" >&2
  exit 1
}

info() {
  echo "[BILGI] $*"
}

warn() {
  echo "[UYARI] $*" >&2
}

[ -x "${NODE_BIN}" ] || fail "Paketlenmiş Node.js bulunamadı: ${NODE_BIN}. Paket bütünlüğünü kontrol edin."
[ -f "${SERVER_JS}" ] || fail "Uygulama giriş dosyası bulunamadı: ${SERVER_JS}. Beklenen standalone çıktı: <paket>/app/server.js"
[ -f "${SCHEMA_PATH}" ] || fail "Prisma şeması bulunamadı: ${SCHEMA_PATH}"

mkdir -p "${DB_DIR}" "${UPLOADS_DIR}" "${LOG_DIR}" "${RUN_DIR}"

# PID kontrolü: zaten çalışıyor mu?
if [ -f "${PID_FILE}" ]; then
  OLD_PID="$(cat "${PID_FILE}" 2>/dev/null || true)"
  if [ -n "${OLD_PID}" ] && kill -0 "${OLD_PID}" 2>/dev/null; then
    info "Uygulama zaten çalışıyor (PID: ${OLD_PID}). Durdurmak için: ${ROOT}/bin/stop.sh"
    info "Adres: http://${HOSTNAME}:${PORT}"
    exit 0
  fi
  rm -f "${PID_FILE}"
fi

export HOSTNAME
export PORT
export DATABASE_URL="file:${DB_DIR}/app.db"
export NEREDEO_DATA_DIR="${DATA_DIR}"
export NEREDEO_UPLOADS_DIR="${UPLOADS_DIR}"
export NODE_ENV="${NODE_ENV:-production}"
# Next standalone varsayılan olarak PORT/HOSTNAME kullanır; uyumluluk için:
export HOST="${HOSTNAME}"

info "Kök dizin: ${ROOT}"
info "Veri dizini (izole): ${DATA_DIR}"
info "DATABASE_URL=${DATABASE_URL}"

run_migrations() {
  if [ ! -d "${MIGRATIONS_DIR}" ]; then
    warn "Migration dizini bulunamadı (${MIGRATIONS_DIR}); şema hazırlama atlanıyor."
    return 0
  fi

  # Olası paketlenmiş Prisma CLI konumları (standalone/ek kopyalar)
  local candidates=(
    "${APP_DIR}/node_modules/prisma/build/index.js"
    "${ROOT}/node_modules/prisma/build/index.js"
  )

  for cli in "${candidates[@]}"; do
    if [ -f "${cli}" ]; then
      info "Prisma migrate deploy çalıştırılıyor: ${cli}"
      (cd "${APP_DIR}" && "${NODE_BIN}" "${cli}" migrate deploy --schema="${SCHEMA_PATH}") && return 0
      warn "Prisma migrate deploy başarısız oldu (CLI: ${cli})."
      break
    fi
  done

  if [ -x "${NPX_BIN}" ] && [ -d "${APP_DIR}/node_modules/prisma" ]; then
    info "Prisma migrate deploy npx ile deneniyor..."
    (cd "${APP_DIR}" && "${NPX_BIN}" --no-install prisma migrate deploy --schema="${SCHEMA_PATH}") && return 0 || warn "npx ile migrate deploy başarısız oldu."
  fi

  if [ -f "${DB_DIR}/app.db" ]; then
    warn "Migration otomatik uygulanamadı ancak mevcut veritabanı bulundu: ${DB_DIR}/app.db. Uygulama mevcut şema ile başlatılacak."
    return 0
  fi

  warn "Migration otomatik uygulanamadı ve veritabanı yok. İlk çalıştırmada şema eksik olabilir. Paketlemede Prisma CLI/migration desteğini doğrulayın (Paket A/B entegrasyonu)."
  return 0
}

run_migrations

info "Sunucu başlatılıyor: http://${HOSTNAME}:${PORT}"
cd "${APP_DIR}"
nohup "${NODE_BIN}" "${SERVER_JS}" >> "${LOG_FILE}" 2>&1 &
NEW_PID=$!

sleep 1
if ! kill -0 "${NEW_PID}" 2>/dev/null; then
  fail "Sunucu başlatılamadı. Günlükleri kontrol edin: ${LOG_FILE}"
fi

echo "${NEW_PID}" > "${PID_FILE}"
info "Başlatıldı (PID: ${NEW_PID})."
info "Günlük: ${LOG_FILE}"
info "Durdurmak için: ${ROOT}/bin/stop.sh"