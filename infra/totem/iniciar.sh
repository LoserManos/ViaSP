#!/usr/bin/env bash
# Sobe o totem ViaSP em produção com um único comando (ISS-22.2):
# build do frontend (se preciso) + backend servindo a API e o frontend em http://127.0.0.1:8000.
#
# Uso: infra/totem/iniciar.sh [--build] [--quiosque] [--porta N]
#   --build     refaz o build do frontend mesmo que ele já exista
#   --quiosque  abre o navegador em modo quiosque quando o backend responder
set -euo pipefail

RAIZ="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
BACKEND="$RAIZ/backend"
FRONTEND="$RAIZ/frontend"
PORTA=8000
REFAZER_BUILD=false
QUIOSQUE=false

while [[ $# -gt 0 ]]; do
  case "$1" in
    --build) REFAZER_BUILD=true ;;
    --quiosque) QUIOSQUE=true ;;
    --porta) PORTA="$2"; shift ;;
    -h|--help) sed -n '2,7p' "$0"; exit 0 ;;
    *) echo "Opção desconhecida: $1" >&2; exit 2 ;;
  esac
  shift
done

if [[ ! -f "$BACKEND/.env" ]]; then
  echo "Falta backend/.env. Copie backend/.env.example e preencha SPTRANS_TOKEN e PARADA_CODIGO." >&2
  exit 1
fi

PYTHON="$BACKEND/.venv/bin/python"
if [[ ! -x "$PYTHON" ]]; then
  echo "Falta o ambiente virtual em backend/.venv. Rode infra/totem/instalar.sh primeiro." >&2
  exit 1
fi

if $REFAZER_BUILD || [[ ! -f "$FRONTEND/dist/index.html" ]]; then
  echo "Gerando o build de produção do frontend..."
  (cd "$FRONTEND" && npm ci --no-audit --no-fund && npm run build)
fi

if $QUIOSQUE; then
  (
    for _ in $(seq 1 60); do
      if curl -fsS "http://127.0.0.1:$PORTA/api/saude" >/dev/null 2>&1; then
        exec "$RAIZ/infra/totem/abrir-quiosque.sh" "http://127.0.0.1:$PORTA"
      fi
      sleep 1
    done
    echo "O backend não respondeu em 60 s; navegador não foi aberto." >&2
  ) &
fi

cd "$BACKEND"
exec "$PYTHON" -m app --host 127.0.0.1 --porta "$PORTA"
