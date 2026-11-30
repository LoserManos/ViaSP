# Sprint 6: Robustez, totem e qualidade
> **Período:** 02/11/2026 a 08/11/2026 (prazo do milestone) · trabalho concluído entre 08/11 e 29/11/2026
> **Milestone no GitHub:** Sprint 6 (12 issues)
---
## 1. Planejamento da Sprint
### 1.1 Objetivo da Sprint
    - Proteger a API externa (cache) e registrar logs de uso.
    - Completar as US05 a US08 (mapa, previsões em tempo real, falhas e nova tentativa) e a US04 (inatividade).
    - Preparar a execução no totem (modo quiosque) e iniciar a fase de testes (plano, unitários, integração e E2E).

## 2. Fechamento da Sprint (review)

| Issue | Entrega | Situação |
| :--- | :--- | :--- |
| #67 ISS-11 | Cache em memória com fallback desatualizado ([ADR-003](../produto/decisoes/ADR-003-cache-com-fallback.md)) | Fechada em 08/11 |
| #69 ISS-18 | Previsões em tempo real (polling e contagem regressiva) e horário de atualização | Fechada em 08/11 |
| #70 ISS-19 | Mapa com a localização do ponto | Fechada em 12/11 |
| #68 ISS-12 | Logs de uso em segundo plano | Fechada em 28/11 |
| #71 ISS-20 | Falhas, catálogo de mensagens e "Tentar novamente" (PR #106) | Fechada em 28/11 |
| #72 ISS-21 | Retorno por inatividade (PR #107) | Fechada em 28/11 |
| #73 ISS-22 | Modo quiosque e execução no totem (PR #109) | Fechada em 29/11 |
| #77 ISS-30 | Testes do frontend com cobertura no CI (PR #111) | Fechada em 29/11 |
| #75 ISS-28 | Plano de testes (PR #108) | Plano mergeado; a issue fecha com a #74, como ela própria prevê |
| #76 ISS-29 | Testes do backend com cobertura no CI (PR #110) | Mergeado; contrato com a API real executado em 29/11 (4 testes aprovados) |
| #74 ISS-23 | Integração ponta a ponta do MVP (PR #114) | Mergeado; coluna B do roteiro executada com a API real em 29/11 |
| #78 ISS-31 | Testes de aceitação com Playwright (PR #122) | Fechada em 29/11 |

**O que funcionou:** a validação com a pilha completa e a SPTrans simulada encontrou defeitos críticos que os testes unitários não pegavam, como o local inventado na tela inicial e o "Você está aqui" por nome fixo. Todos foram corrigidos com testes de regressão.

**O que não funcionou:** a sprint estourou o prazo em cerca de três semanas, porque o grupo acumulou as tarefas de qualidade para o fim. A API real respondeu 403 da Cloudflare a partir de uma das máquinas de desenvolvimento, o que atrasou a validação ao vivo até ela ser feita de outra rede, em 29/11.

**Ação para a próxima iteração:** escrever os testes de cada funcionalidade no mesmo PR e rodar o teste de contrato com a API real periodicamente, de uma rede liberada.
