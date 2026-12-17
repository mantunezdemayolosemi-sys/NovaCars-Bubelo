#!/bin/zsh
set -e
cd -- "${0:A:h}"
url="http://localhost:${PORT:-4173}"
if curl -fsS --max-time 4 "$url/admin" | grep -qi 'Panel del taller'; then
  echo "Bubelo ya está en marcha. Panel del taller en $url/admin"
  open "$url"
  exit 0
fi
if [[ ! -d node_modules ]]; then npm ci; fi
if [[ ! -f dist/bubelo.js || ! -f dist/admin/index.html ]]; then npm run build; fi
echo "Mantén esta ventana abierta para usar la demo. Para detenerla pulsa Control + C."
( for n in {1..60}; do
    if curl -fs --max-time 2 "$url/" >/dev/null; then open "$url"; break; fi
    sleep 1
  done ) &
exec node server/start.mjs
