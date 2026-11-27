#!/usr/bin/env bash
# Sade: Linux portable paketini tek komutla başlatır; kendi Node'unu, verisini ve şifresini paket içinde tutar.
# Teknik: Kökü app/ varlığına göre çözer, şablon DB'den app.db oluşturur, rastgele şifre yazar, migrate deploy çalıştırır ve app/idle-server.js'ı PID ile arka planda başlatır.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
if [ -d "${SCRIPT_DIR}/app" ]; then
  ROOT="${SCRIPT_DIR}"
else
  ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
fi

NODE_BIN="${ROOT}/runtime/node/bin/node"
NPX_BIN="${ROOT}/runtime/node/bin/npx"
APP_DIR="${ROOT}/app"
SERVER_JS="${APP_DIR}/server.js"
IDLE_SERVER_JS="${APP_DIR}/idle-server.js"
PRISMA_DIR="${ROOT}/prisma"
SCHEMA_PATH="${PRISMA_DIR}/schema.prisma"
MIGRATIONS_DIR="${PRISMA_DIR}/migrations"

DATA_DIR="${ROOT}/data"
DB_DIR="${DATA_DIR}/db"
TEMPLATE_DB="${DB_DIR}/template.db"
APP_DB="${DB_DIR}/app.db"
UPLOADS_DIR="${DATA_DIR}/uploads"
LOG_DIR="${DATA_DIR}/logs"
RUN_DIR="${DATA_DIR}/run"
PASSWORD_FILE="${DATA_DIR}/admin-password.txt"
LOG_FILE="${LOG_DIR}/neredeo.log"
PID_FILE="${RUN_DIR}/neredeo.pid"

BIND_HOST="${BIND_HOST:-0.0.0.0}"
HOSTNAME="${BIND_HOST:-0.0.0.0}"
PORT="${PORT:-3000}"
export HOSTNAME
export PORT
export NODE_ENV="${NODE_ENV:-production}"
export HOST="${HOSTNAME}"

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
[ -f "${SERVER_JS}" ] || fail "Next standalone girişi bulunamadı: ${SERVER_JS}"
[ -f "${IDLE_SERVER_JS}" ] || fail "Boşta kapanma sarmalayıcısı bulunamadı: ${IDLE_SERVER_JS}"
[ -f "${SCHEMA_PATH}" ] || fail "Prisma şeması bulunamadı: ${SCHEMA_PATH}"
[ -f "${TEMPLATE_DB}" ] || fail "Boş veritabanı şablonu bulunamadı: ${TEMPLATE_DB}"

mkdir -p "${DB_DIR}" "${UPLOADS_DIR}" "${LOG_DIR}" "${RUN_DIR}"

if [ -f "${PID_FILE}" ]; then
  OLD_PID="$(cat "${PID_FILE}" 2>/dev/null || true)"
  if [ -n "${OLD_PID}" ] && kill -0 "${OLD_PID}" 2>/dev/null; then
    info "Uygulama zaten çalışıyor (PID: ${OLD_PID}). Kapatmak için: ${ROOT}/DURDUR.sh"
    info "Adres: http://localhost:${PORT}"
    exit 0
  fi
  rm -f "${PID_FILE}"
fi

if [ ! -f "${APP_DB}" ]; then
  cp "${TEMPLATE_DB}" "${APP_DB}"
  info "Veritabanı şablondan oluşturuldu: ${APP_DB}"
fi

if [ ! -s "${PASSWORD_FILE}" ]; then
  GENERATED="$("${NODE_BIN}" -e 'process.stdout.write(require("crypto").randomBytes(16).toString("hex").slice(0,16))')"
  printf '%s' "${GENERATED}" > "${PASSWORD_FILE}"
  info "İlk yönetici şifresi oluşturuldu: ${PASSWORD_FILE}"
fi
chmod 600 "${PASSWORD_FILE}" 2>/dev/null || true
ADMIN_PASSWORD="$(cat "${PASSWORD_FILE}")"

export DATABASE_URL="file:${APP_DB}"
export NEREDEO_DATA_DIR="${DATA_DIR}"
export NEREDEO_UPLOADS_DIR="${UPLOADS_DIR}"
export NEREDEO_SECURE_COOKIES="${NEREDEO_SECURE_COOKIES:-0}"
export ADMIN_PASSWORD

run_migrations() {
  if [ ! -d "${MIGRATIONS_DIR}" ]; then
    warn "Migration dizini bulunamadı (${MIGRATIONS_DIR}); şema hazırlama atlanıyor."
    return 0
  fi

  local candidates=(
    "${APP_DIR}/node_modules/prisma/build/index.js"
    "${ROOT}/node_modules/prisma/build/index.js"
  )

  for cli in "${candidates[@]}"; do
    if [ -f "${cli}" ]; then
      if (cd "${APP_DIR}" && "${NODE_BIN}" "${cli}" migrate deploy --schema="${SCHEMA_PATH}"); then
        return 0
      fi
      warn "Prisma migrate deploy başarısız oldu (CLI: ${cli})."
      break
    fi
  done

  if [ -x "${NPX_BIN}" ] && [ -d "${APP_DIR}/node_modules/prisma" ]; then
    if (cd "${APP_DIR}" && "${NPX_BIN}" --no-install prisma migrate deploy --schema="${SCHEMA_PATH}"); then
      return 0
    fi
    warn "npx ile migrate deploy başarısız oldu."
  fi

  warn "Migration otomatik uygulanamadı; mevcut veritabanıyla devam ediliyor: ${APP_DB}"
}

run_migrations

info "Sunucu başlatılıyor: http://localhost:${PORT} (LAN: http://${HOSTNAME}:${PORT})"
cd "${APP_DIR}"
nohup "${NODE_BIN}" "${IDLE_SERVER_JS}" >> "${LOG_FILE}" 2>&1 &
NEW_PID=$!

sleep 1
if ! kill -0 "${NEW_PID}" 2>/dev/null; then
  fail "Sunucu başlatılamadı. Günlüğü kontrol edin: ${LOG_FILE}"
fi

echo "${NEW_PID}" > "${PID_FILE}"

if [ "${NEREDEO_OPEN_BROWSER:-1}" != "0" ] && [ -n "${DISPLAY:-}" ] && command -v xdg-open >/dev/null 2>&1; then
  xdg-open "http://localhost:${PORT}" >/dev/null 2>&1 || true
fi

info "Başlatıldı (PID: ${NEW_PID})."
info "Yönetici şifresi: ${PASSWORD_FILE} (girişten sonra Ayarlar'dan değiştirin)"
info "Günlük: ${LOG_FILE} — kapatmak için: ${ROOT}/DURDUR.sh"
