#!/usr/bin/env bash
# Mənim Klassik Kitabxanam — Mac/Linux üçün başlatma faylı
cd "$(dirname "$0")" || exit 1
pause() { read -r -p "Çıxmaq üçün Enter basın..." _; }
if ! command -v node >/dev/null 2>&1; then
  echo "Node.js tapılmadı. https://nodejs.org saytından LTS versiyasını quraşdırın, sonra bu faylı yenidən açın."
  pause; exit 1
fi
if [ "$(node -p "process.versions.node.split('.')[0]")" -lt 22 ]; then
  echo "Node.js $(node -v) köhnədir. 22 və ya daha yeni versiya lazımdır: https://nodejs.org"
  pause; exit 1
fi
if [ ! -d node_modules ]; then
  echo "İlk dəfə: paketlər qurulur (internet lazımdır)..."
  npm ci --omit=dev || { echo "Paketlərin qurulması alınmadı."; pause; exit 1; }
fi
PORT="${PORT:-3000}"
( sleep 2; { command -v open >/dev/null 2>&1 && open "http://localhost:$PORT"; } || { command -v xdg-open >/dev/null 2>&1 && xdg-open "http://localhost:$PORT"; } || true ) >/dev/null 2>&1 &
exec node server.js
