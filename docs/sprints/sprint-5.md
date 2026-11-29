# Sprint 5: Integração com a SPTrans e telas principais
> **Período:** 27/10/2026 a 01/11/2026 (prazo do milestone) · trabalho concluído até 08/11/2026
> **Milestone no GitHub:** Sprint 5 (10 issues, todas fechadas)
---
## 1. Planejamento da Sprint
### 1.1 Objetivo da Sprint
    - Implementar o ClienteSPTrans e o ServicoConsulta contra a API Olho Vivo real.
    - Congelar o contrato da API REST.
    - Construir as telas Início e Detalhe da Linha e a busca por teclado virtual (US01 a US03).

## 2. Fechamento da Sprint (review)

| Issue | Entrega | Fechada em |
| :--- | :--- | :--- |
| #56 ISS-05 | ClienteSPTrans: autenticação, reautenticação, exceções e token mascarado | 28/10/2026 |
| #58 ISS-06 | ClienteSPTrans: linhas e paradas | 31/10/2026 |
| #59 ISS-07 | ClienteSPTrans: previsões de chegada | 31/10/2026 |
| #60 ISS-08 | ServicoConsulta: linhas do ponto (US01/US02) | 01/11/2026 |
| #61 ISS-09 | ServicoConsulta: previsões ordenadas (US06) | 01/11/2026 |
| #62 ISS-10 | ServicoConsulta: itinerário simplificado (US03) | 01/11/2026 |
| #63 ISS-13 | API REST e contrato congelado ([api.md](../produto/api.md)), erros padronizados | 02/11/2026 |
| #64 ISS-15 | Tela inicial: linhas do ponto e sentidos | 03/11/2026 |
| #66 ISS-17 | Detalhe da linha: itinerário | 03/11/2026 |
| #65 ISS-16 | Busca por toque e teclado virtual | 08/11/2026 |

**O que funcionou:** dividir o backend em cliente, serviço e rotas permitiu trabalho paralelo, e as fixtures reais do spike deixaram os testes determinísticos.

**O que não funcionou:** a estratégia de linhas do ponto (opção c do ADR-001) se mostrou inviável contra a API real, com mais de 10 s e resultado vazio, e foi revista duas vezes ([ADR-001, seções 6 e 7](../produto/decisoes/ADR-001-linhas-do-ponto.md)). As telas e a busca passaram do prazo da sprint em até uma semana.
