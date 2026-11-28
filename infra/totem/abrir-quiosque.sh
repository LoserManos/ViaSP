#!/usr/bin/env bash
# Abre o totem no Chromium em modo quiosque e o reabre se for fechado (ISS-22.2).
# Uso: infra/totem/abrir-quiosque.sh [URL]   (padrão: http://127.0.0.1:8000)
set -uo pipefail

URL="${1:-http://127.0.0.1:8000}"

NAVEGADOR=""
for candidato in chromium chromium-browser google-chrome google-chrome-stable; do
  if command -v "$candidato" >/dev/null 2>&1; then
    NAVEGADOR="$candidato"
    break
  fi
done
if [[ -z "$NAVEGADOR" ]]; then
  echo "Chromium ou Google Chrome não encontrado. Instale o pacote chromium." >&2
  exit 1
fi

if [[ -n "${DISPLAY:-}" ]] && command -v xset >/dev/null 2>&1; then
  xset s off -dpms s noblank || true
fi

for _ in $(seq 1 60); do
  curl -fsS "$URL/api/saude" >/dev/null 2>&1 && break
  sleep 1
done

PERFIL="${XDG_RUNTIME_DIR:-/tmp}/viasp-quiosque"

while true; do
  rm -rf "$PERFIL"
  "$NAVEGADOR" \
    --kiosk \
    --incognito \
    --user-data-dir="$PERFIL" \
    --no-first-run \
    --noerrdialogs \
    --disable-infobars \
    --disable-session-crashed-bubble \
    --disable-translate \
    --disable-features=Translate,TouchpadOverscrollHistoryNavigation \
    --disable-pinch \
    --overscroll-history-navigation=0 \
    --check-for-update-interval=31536000 \
    --autoplay-policy=no-user-gesture-required \
    "$URL"
  sleep 2
done
