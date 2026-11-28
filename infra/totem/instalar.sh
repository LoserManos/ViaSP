#!/usr/bin/env bash
# Instala o totem ViaSP para subir sozinho a cada inicialização (ISS-22.2):
# venv do backend, build do frontend, serviço systemd de usuário e autostart do quiosque.
# Uso: infra/totem/instalar.sh   (rode com o usuário que faz login automático no totem)
set -euo pipefail

RAIZ="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
DIR_SYSTEMD="$HOME/.config/systemd/user"
DIR_AUTOSTART="$HOME/.config/autostart"

for comando in python3 npm curl systemctl; do
  command -v "$comando" >/dev/null 2>&1 || { echo "Comando necessário não encontrado: $comando" >&2; exit 1; }
done

if [[ ! -f "$RAIZ/backend/.env" ]]; then
  cp "$RAIZ/backend/.env.example" "$RAIZ/backend/.env"
  echo "Criado backend/.env a partir do exemplo. Preencha SPTRANS_TOKEN e PARADA_CODIGO e rode de novo." >&2
  exit 1
fi

echo "1/4 Backend: ambiente virtual e dependências"
python3 -m venv "$RAIZ/backend/.venv"
"$RAIZ/backend/.venv/bin/pip" install --quiet --upgrade pip
"$RAIZ/backend/.venv/bin/pip" install --quiet -r "$RAIZ/backend/requirements.txt"

echo "2/4 Frontend: build de produção"
(cd "$RAIZ/frontend" && npm ci --no-audit --no-fund && npm run build)

echo "3/4 Serviço systemd do backend"
mkdir -p "$DIR_SYSTEMD"
sed "s|@RAIZ@|$RAIZ|g" "$RAIZ/infra/totem/viasp-backend.service" > "$DIR_SYSTEMD/viasp-backend.service"
systemctl --user daemon-reload
systemctl --user enable --now viasp-backend.service
if [[ "$(loginctl show-user "$USER" --property=Linger --value 2>/dev/null)" != "yes" ]]; then
  echo "Habilitando linger para o serviço subir no boot, antes do login (pode pedir a senha de sudo)."
  sudo loginctl enable-linger "$USER"
fi

echo "4/4 Autostart do navegador em modo quiosque"
mkdir -p "$DIR_AUTOSTART"
sed "s|@RAIZ@|$RAIZ|g" "$RAIZ/infra/totem/viasp-quiosque.desktop" > "$DIR_AUTOSTART/viasp-quiosque.desktop"
chmod +x "$RAIZ/infra/totem/"*.sh

echo
echo "Pronto. Backend: systemctl --user status viasp-backend  ·  logs: journalctl --user -u viasp-backend -f"
echo "Configure o login automático deste usuário (docs/produto/instalacao.md) e reinicie para testar."
