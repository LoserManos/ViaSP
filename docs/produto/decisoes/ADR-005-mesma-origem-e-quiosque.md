# ADR-005: Frontend na mesma origem da API, em Chromium no modo quiosque

**Data:** 28/11/2026 (PR #109; registrado como ADR em 29/11/2026) · **Status:** Aceito · **Relacionado:** ISS-22 (#73)

## Contexto
O totem precisa:
- subir backend e frontend com um comando;
- abrir em tela cheia, sem que o passageiro consiga sair da aplicação;
- voltar sozinho depois de um reinício.

Rodar o Vite e o FastAPI separados exigiria dois processos, CORS e um proxy.

## Decisão
- O **FastAPI serve o build do React** (`frontend/dist`) em `/`, depois das rotas `/api`, quando o build existe (`FRONTEND_DIST_CAMINHO`). Frontend e API ficam na **mesma origem** (`http://127.0.0.1:8000`).
- O **Chromium roda em `--kiosk`** (`infra/totem/abrir-quiosque.sh`) e é reaberto se for fechado. No build de produção, o app bloqueia menu de contexto, seleção, arrastar e zoom (`frontend/src/quiosque.js`).
- Um **serviço systemd de usuário** (`viasp-backend.service`, `Restart=always`, com linger) sobe o backend no boot. Um autostart da sessão gráfica abre o quiosque.

## Consequências
- Um único processo e uma única porta, sem CORS em produção. O desenvolvimento continua com `npm run dev` + proxy.
- A plataforma alvo é Linux com systemd. Outros sistemas precisam de scripts equivalentes.
- Atalhos reservados pelo navegador (como `Ctrl+N`) não podem ser bloqueados pela página. A mitigação é uma sessão dedicada ou não oferecer teclado físico.
