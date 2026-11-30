# Entrega 3 — Implementação e testes

**Projeto:** ViaSP — Ponto de Ônibus Inteligente.

**Prazo:** 01/12/2026 (milestone "Entrega 3: Implementação e Testes" no GitHub).

**Versão entregue:** tag `v0.3.0` na `main`.

Esta entrega reúne a solução implementada, os testes e os documentos de qualidade pedidos no [enunciado do trabalho](../enunciado/enunciado-trabalho.md#entrega-3--implementação-e-testes).

## Materiais da entrega

| Requisito do enunciado | Documento ou link |
| --- | --- |
| Arquitetura de software completa e documentada | [Arquitetura como construída](../produto/arquitetura.md): componentes, implantação no totem, fluxos e sequência com cache e falhas, como rodar e onde mexer, rastreabilidade US → código → teste · [Diagrama de classes](../produto/diagrama-de-classes.md) · [Decisões de arquitetura (ADR-001 a ADR-006)](../produto/decisoes/README.md) · [Contrato da API REST](../produto/api.md) |
| Solução implementada e testada | Código em [`backend/`](../../backend) (FastAPI) e [`frontend/`](../../frontend) (React), cobrindo as **US01 a US08** do MVP · [Instalação e execução no totem](../produto/instalacao.md) · [Roteiro de validação do MVP](../qualidade/roteiro-validacao-mvp.md) |
| Integração efetiva com a API de dados abertos | `ClienteSPTrans` com autenticação, previsões em tempo real, linhas e paradas da **API Olho Vivo** ([arquitetura, seção 3](../produto/arquitetura.md#3-fluxo-de-dados)) e o **GTFS da SPTrans** ([ADR-001](../produto/decisoes/ADR-001-linhas-do-ponto.md), [ADR-002](../produto/decisoes/ADR-002-gtfs-local.md)). Testes com as respostas reais gravadas e teste de contrato `pytest -m integration` |
| Plano de testes das funcionalidades desenvolvidas | [Plano de testes](../qualidade/plano-de-testes.md): níveis, ferramentas, ambientes, metas de cobertura e matriz US → critério → teste |
| Relatório dos testes realizados (unitários, de integração e/ou de aceitação) | [Relatório de testes](../qualidade/relatorio-de-testes.md): **178** testes no backend (97% de cobertura), **159** no frontend (93,8%) e **28** cenários de aceitação no Playwright, todos aprovados |
| Relatório das refatorações realizadas | [Relatório de refatorações](../qualidade/relatorio-de-refatoracoes.md) |
| Código-fonte atualizado no repositório | [LoserManos/ViaSP](https://github.com/LoserManos/ViaSP), tag `v0.3.0` |

### Documentos complementares

- [Plano de manutenção e evolução](../produto/manutencao-e-evolucao.md): rotinas, monitoramento pelos logs, mudanças na API da SPTrans e roteiro de evolução (US09 a US15).
- [Catálogo de mensagens de erro](../produto/catalogo-erros.md) (US08).
- Sprint reviews: [Sprint 4](../sprints/sprint-4.md) · [Sprint 5](../sprints/sprint-5.md) · [Sprint 6](../sprints/sprint-6.md) · [Sprint 7](../sprints/sprint-7.md).

## O que foi implementado (MVP)

| US | Funcionalidade | Situação |
| --- | --- | --- |
| US01 | Linhas do ponto e seus sentidos (malha do GTFS + previsão em tempo real) | ✅ |
| US02 | Busca por toque e teclado virtual (e busca por voz no navegador, quando disponível) | ✅ |
| US03 | Itinerário da linha com destino, paradas e "Você está aqui" | ✅ |
| US04 | Retorno automático à tela inicial por inatividade, com aviso | ✅ |
| US05 | Mapa com a localização do ponto (Leaflet + OpenStreetMap) | ✅ |
| US06 | Previsão de chegada dos próximos ônibus, com atualização a cada 30 s e contagem regressiva | ✅ |
| US07 | Horário da última atualização e aviso de dado desatualizado | ✅ |
| US08 | Mensagens claras para cada falha, "Tentar novamente" e último dado mantido | ✅ |
| — | Execução no totem: build servido pelo backend, Chromium em modo quiosque, volta sozinho após reinício | ✅ |

As US09 a US15 (acessibilidade avançada, voz e rotas) ficam para as próximas versões, conforme o [plano de evolução](../produto/manutencao-e-evolucao.md#4-roteiro-de-evolução-iss-352).

## Como rodar

```bash
# Desenvolvimento
cd backend && python -m venv .venv && source .venv/bin/activate && pip install -r requirements-dev.txt
cp .env.example .env               # SPTRANS_TOKEN e PARADA_CODIGO
python -m app --dev                # http://localhost:8000/docs
cd ../frontend && npm ci && npm run dev    # http://localhost:5173

# Totem / produção (um comando)
infra/totem/iniciar.sh --quiosque

# Testes
cd backend && pytest --cov
cd frontend && npm run test:cobertura && npm run test:e2e
```

## Pendências conhecidas

- **Clareza das mensagens lida por alguém de fora do grupo** (ISS-20.1), conforme o [relatório de testes, seção 5](../qualidade/relatorio-de-testes.md#5-pendências).
- O contrato com a API real (`pytest -m integration`, 4 testes) e a coluna B do [roteiro de validação](../qualidade/roteiro-validacao-mvp.md) foram executados em 29/11/2026 com a API Olho Vivo real. A pequena lista de defeitos de baixa gravidade encontrados está na seção 3 do roteiro.
- A dívida técnica e os riscos estão listados no [relatório de refatorações](../qualidade/relatorio-de-refatoracoes.md#4-dívida-técnica-restante-para-as-próximas-iterações) e no [plano de manutenção](../produto/manutencao-e-evolucao.md#5-riscos-conhecidos).

## Checklist da Entrega 3

- [x] Arquitetura de software completa e documentada.
- [x] Solução implementada e testada.
- [x] Integração efetiva com a API de dados abertos escolhida (implementada, testada com respostas reais gravadas e validada ao vivo com a API real em 29/11/2026).
- [x] Plano de testes das funcionalidades desenvolvidas.
- [x] Relatório dos testes realizados (unitários, de integração e de aceitação).
- [x] Relatório das refatorações realizadas.
- [x] Código-fonte atualizado no repositório (tag `v0.3.0`).
