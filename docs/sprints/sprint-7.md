# Sprint 7: Documentação e fechamento da Entrega 3
> **Período:** 09/11/2026 a 11/11/2026 (prazo do milestone) · trabalho concluído em 29/11/2026
> **Milestone no GitHub:** Sprint 7 (5 issues)
---
## 1. Planejamento da Sprint
### 1.1 Objetivo da Sprint
    - Relatórios de testes e de refatorações, arquitetura completa, plano de manutenção e fechamento da Entrega 3.

## 2. Fechamento da Sprint (review)

| Issue | Entrega | Situação |
| :--- | :--- | :--- |
| #81 ISS-34 | [Arquitetura como construída](../produto/arquitetura.md), diagrama de classes e ADRs (PR #117) | Fechada em 29/11 |
| #82 ISS-35 | [Plano de manutenção e evolução](../produto/manutencao-e-evolucao.md) (PR #118) | Fechada em 29/11 |
| #80 ISS-33 | Varredura de *code smells* e [relatório de refatorações](../qualidade/relatorio-de-refatoracoes.md) (PR #119) | Fechada em 29/11 |
| #79 ISS-32 | [Relatório de testes](../qualidade/relatorio-de-testes.md): 178 + 159 + 28 testes aprovados (PR #123) | Fechada em 29/11 |
| #83 ISS-36 | [Entrega 3](../entregas/entrega-3.md), README, sprint reviews e tag `v0.3.0` | Fechada em 29/11 (PR #124), tag `v0.3.0` |

Defeitos encontrados e corrigidos na sprint: #112, #113 e #120 (linha do GTFS trocada por outra, encontrada pelos testes E2E), além dos dados inventados na tela de detalhe (ISS-33).

**Retrospectiva da Entrega 3:**
- **Manter:** fixtures reais e SPTrans simulada, PRs pequenos com CI verde e decisões registradas em ADRs.
- **Melhorar:** cumprir os prazos dos milestones, porque as Sprints 6 e 7 passaram do prazo em semanas. Também revisar os PRs no mesmo dia, para não empilhar branches dependentes.
- **Próximos passos:** contrato e roteiro com a API real executados em 29/11, depois do fechamento; seguem a dívida técnica do relatório de refatorações e a Entrega 4 (artigo) e a 5 (apresentação).
