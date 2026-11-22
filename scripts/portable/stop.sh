#!/usr/bin/env bash
# Sade: Linux portable paketini kayıtlı PID ile durdurur.
# Teknik: data/run/neredeo.pid dosyasındaki PID'yi nazikçe sonlandırır, gerekirse kill -9 yapar ve rm -f ile temizler; paket yolları v1 ile aynıdır.
set -euo pipefail

# NeredeO Linux Portable - stop.sh

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"

RUN_DIR="${ROOT}/data/run"
PID_FILE="${RUN_DIR}/neredeo.pid"

info() {
  echo "[BILGI] $*"
}

warn() {
  echo "[UYARI] $*" >&2
}

fail() {
  echo "[HATA] $*" >&2
  exit 1
}

if [ ! -f "${PID_FILE}" ]; then
  warn "PID dosyası bulunamadı: ${PID_FILE}. Çalışan bir portable süreç yok veya farklı konumdan başlatılmış olabilir."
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

# Nazik kapanma için bekle
for _ in 1 2 3 4 5 6 7 8 9 10; do
  if ! kill -0 "${PID}" 2>/dev/null; then
    rm -f "${PID_FILE}"
    info "Uygulama durduruldu."
    exit 0
  fi
  sleep 1
done

warn "Süreç zamanında kapanmadı, SIGKILL gönderiliyor (PID: ${PID})..."
kill -9 "${PID}" 2>/dev/null || true
rm -f "${PID_FILE}"
info "Uygulama zorla durduruldu."