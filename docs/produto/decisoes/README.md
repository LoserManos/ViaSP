# Decisões de arquitetura (ADRs)

> **Issue:** ISS-34.4 (#81). Cada ADR registra o contexto, a decisão, as consequências e o status. Uma decisão revista ganha uma seção datada no próprio ADR, sem apagar o histórico.

| ADR | Decisão | Status | Onde aparece no código |
| :--- | :--- | :--- | :--- |
| [ADR-001](ADR-001-linhas-do-ponto.md) | Linhas do ponto: malha do GTFS + previsão em tempo real da Olho Vivo (abordagem híbrida) | Aceito (revisado em 02/11 e 04/11/2026) | `ServicoConsulta.buscar_linhas`, `ClienteSPTrans.buscar_linhas_com_previsao` |
| [ADR-002](ADR-002-gtfs-local.md) | GTFS da SPTrans importado em SQLite como fonte de paradas, coordenadas e itinerários | Aceito | `RepositorioParadas`, `main._carregar_gtfs` |
| [ADR-003](ADR-003-cache-com-fallback.md) | Cache em memória com TTL por tipo e fallback para o último dado, marcado como desatualizado | Aceito | `ServicoConsulta`, `ListaCacheada`, `X-Dados-Desatualizados` |
| [ADR-004](ADR-004-erros-padronizados.md) | Erros padronizados no backend e catálogo de mensagens simples no frontend | Aceito | `main.py` (handlers), `excecoes.py`, `frontend/src/servicos/erro.js` |
| [ADR-005](ADR-005-mesma-origem-e-quiosque.md) | Frontend servido pelo FastAPI na mesma origem, em Chromium no modo quiosque e com systemd | Aceito | `main._montar_frontend`, `infra/totem/`, `frontend/src/quiosque.js` |
| [ADR-006](ADR-006-navegacao-por-estado.md) | Navegação por estado no React, sem rotas de URL | Aceito | `frontend/src/App.jsx` |

## Contrato e referências

- [Contrato da API REST](../api.md): rotas, respostas e formato de erro.
- [Catálogo de mensagens de erro](../catalogo-erros.md).
- [Arquitetura](../arquitetura.md) e [diagrama de classes](../diagrama-de-classes.md).

## Como registrar uma nova decisão

1. Copie a estrutura de um ADR existente (Contexto, Decisão, Consequências e Status) para `ADR-00N-titulo-curto.md`.
2. Acrescente uma linha nesta tabela.
3. Se a decisão mudar o contrato da API, atualize `docs/produto/api.md` no mesmo PR.
