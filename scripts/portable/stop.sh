#!/usr/bin/env bash
# Sade: Linux portable paketini kayıtlı PID ile nazikçe durdurur.
# Teknik: Kökü app/ varlığına göre çözer, PID dosyasını doğrular, SIGTERM gönderir, 10 sn bekler ve gerekirse kill -9 ile son çare uygular.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
if [ -d "${SCRIPT_DIR}/app" ]; then
  ROOT="${SCRIPT_DIR}"
else
  ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
fi

RUN_DIR="${ROOT}/data/run"
PID_FILE="${RUN_DIR}/neredeo.pid"

info() {
  echo "[BILGI] $*"
}

warn() {
  echo "[UYARI] $*" >&2
}

if [ ! -f "${PID_FILE}" ]; then
  warn "PID dosyası bulunamadı: ${PID_FILE}. Çalışan bir NeredeO sunucusu yok olabilir."
  exit 0
fi

PID="$(cat "${PID_FILE}" 2>/dev/null || true)"
if [ -z "${PID}" ]; then
  warn "PID dosyası boş. Dosya temizleniyor."
  rm -f "${PID_FILE}"
  exit 0
fi

if ! kill -0 "${PID}" 2>/dev/null; then
  warn "PID ${PID} için çalışan süreç bulunamadı. Eski PID dosyası temizleniyor."
  rm -f "${PID_FILE}"
  exit 0
fi

info "Uygulama durduruluyor (PID: ${PID})..."
kill "${PID}" 2>/dev/null || true

for _ in 1 2 3 4 5 6 7 8 9 10; do
  if ! kill -0 "${PID}" 2>/dev/null; then
    rm -f "${PID_FILE}"
    info "Uygulama durduruldu."
    exit 0
  fi
  sleep 1
done

warn "Süreç zamanında kapanmadı, son çare olarak kill -9 gönderiliyor (PID: ${PID})..."
kill -9 "${PID}" 2>/dev/null || true
rm -f "${PID_FILE}"
info "Uygulama durduruldu."
