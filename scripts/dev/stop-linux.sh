#!/usr/bin/env bash
# Sade: Linux'ta başlatılan uygulamayı kayıtlı PID ile durdurur; PID yoksa riskli toplu sonlandırma yapmaz.
# Teknik: Kökü scripts/dev dizininden uygulama köküne çevirir; scripts/dev/.run/neredeo.pid dosyasını okur, nazik kill sonrası 5 saniye bekler, gerekirse kill -9 uygular ve PID dosyasını rm -f ile temizler.
set -u
cd "$(dirname "$0")/../.."

RUN_DIR="scripts/dev/.run"
PID_FILE="$RUN_DIR/neredeo.pid"

if [ -f "$PID_FILE" ]; then
  PID="$(cat "$PID_FILE" 2>/dev/null || true)"
  if [ -n "${PID}" ] && kill -0 "$PID" 2>/dev/null; then
    echo "Uygulama durduruluyor (PID: $PID)..."
    kill "$PID" 2>/dev/null || true
    for _ in 1 2 3 4 5; do
      if ! kill -0 "$PID" 2>/dev/null; then
        break
      fi
      sleep 1
    done
    if kill -0 "$PID" 2>/dev/null; then
      echo "Süreç kapanmadı, zorla sonlandırılıyor (PID: $PID)..."
      kill -9 "$PID" 2>/dev/null || true
    fi
    rm -f "$PID_FILE"
    echo "Uygulama durduruldu."
    exit 0
  fi

  echo "Kayıtlı PID çalışmıyor veya geçersiz. PID dosyası temizleniyor."
  rm -f "$PID_FILE"
fi

echo "PID dosyası bulunamadı veya çalışan kayıtlı süreç yok ($PID_FILE)."
echo "Riskli toplu süreç sonlandırma yapılmadı. Gerekirse çalışan süreci manuel durdurun."
exit 1
