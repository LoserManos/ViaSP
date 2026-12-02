# Relatório de Testes — ViaSP (Entrega 3)

> **Issue:** ISS-32 (#79) · **Plano:** [plano de testes](plano-de-testes.md) · **Validação manual:** [roteiro de validação do MVP](roteiro-validacao-mvp.md)
>
> **Execução:** 29/11/2026, sobre o estado integrado de todos os PRs da Entrega 3 (`main` + #114, #115, #116, #117, #118, #119, #121 e #122). Ferramentas: pytest 8 + pytest-cov (Python 3.14), Vitest 5 + @vitest/coverage-v8 e Playwright 1.65 (Chromium).

## 1. Resumo

| Nível | Ferramenta | Testes | Aprovados | Reprovados | Cobertura |
| :--- | :--- | ---: | ---: | ---: | :--- |
| Unitário (backend) | pytest | 138 | 138 | 0 | — (ver total) |
| Integração (backend: rotas com `TestClient`) | pytest | 40 | 40 | 0 | — (ver total) |
| **Total backend** | pytest | **178** | **178** | **0** | **97%** das linhas de `app/` (mínimo exigido no CI: 80%) |
| Unitário (frontend: componentes, hooks, serviços) | Vitest | 88 | 88 | 0 | — (ver total) |
| Integração (frontend: telas e `App` com a API simulada) | Vitest | 71 | 71 | 0 | — (ver total) |
| **Total frontend** | Vitest | **159** | **159** | **0** | **93,8%** das linhas de `src/` (82,7% ramos · 91,3% funções) |
| **Aceitação ponta a ponta** | Playwright | **28** | **28** | **0** | 100% dos critérios das US01 a US08 com pelo menos um cenário |
| **Contrato com a API real** | pytest `-m integration` | **4** | **4** | **0** | Executado em 29/11/2026 contra a Olho Vivo (seção 5) |

**365 testes automatizados aprovados de 365** nos níveis que rodam no CI (178 + 159 + 28), além de **4 de 4** no teste de contrato contra a API Olho Vivo real (total de **369/369**). Esses são os números da execução de 29/11. Com a nova interface do totem, o frontend passou a ter 190 testes, e a [seção 8](#8-atualização-de-02122026-nova-interface-do-totem) traz os números atuais. Nenhum teste instável: a suíte do Playwright rodou várias vezes seguidas, com Node 22 e Node 24, sem falha nem nova tentativa, e também passa no job de aceitação do CI.

## 2. Resultados por nível

### 2.1 Backend (pytest)

| Arquivo | Nível | Casos | Resultado |
| :--- | :--- | ---: | :--- |
| `test_cliente_sptrans.py` | Unitário (SPTrans simulada com `httpx.MockTransport` + fixtures reais) | 45 | ✅ |
| `test_servico_consulta.py` | Unitário (cache, TTL, fallback, linhas híbridas, ordenação) | 35 | ✅ |
| `test_repositorio_paradas.py` | Unitário (importação do GTFS e itinerários) | 23 | ✅ |
| `test_dominio.py` | Unitário | 18 | ✅ |
| `test_banco.py` | Unitário (SQLite temporário, logs, migração) | 8 | ✅ |
| `test_sptrans_simulada.py` | Unitário (o próprio simulador usado no E2E) | 7 | ✅ |
| `test_main_cli.py` | Unitário (CLI `python -m app`) | 2 | ✅ |
| `test_integracao_rotas.py` | Integração (rota → serviço → cliente; um cenário por critério da US08) | 17 | ✅ |
| `test_api.py` | Integração (contrato `/api`, formato de erro, logs em segundo plano) | 14 | ✅ |
| `test_api_dev.py` | Integração (rotas `/api/dev`) | 5 | ✅ |
| `test_frontend_estatico.py` | Integração (build servido na mesma origem) | 4 | ✅ |

Cobertura por módulo (linhas): `dominio` 100% · `persistencia` 100% · `api` 96 a 100% · `servicos/cliente_sptrans.py` 95% · `servicos/servico_consulta.py` 93% · `main.py` 98% · **total 97%**. As linhas restantes são ramos defensivos (exceções inesperadas) e o `if __name__ == "__main__"` da CLI.

### 2.2 Frontend (Vitest)

| Arquivo | Nível | Testes | Resultado |
| :--- | :--- | ---: | :--- |
| `api.test.js` | Unitário (cliente HTTP, timeout, catálogo de erros) | 19 | ✅ |
| `componentes.test.jsx` | Unitário (base, cabeçalho, rodapé, `ItemLinha`, ícones, tokens) | 19 | ✅ |
| `AvisoErro.test.jsx` | Unitário | 9 | ✅ |
| `TecladoVirtual.test.jsx` | Unitário | 9 | ✅ |
| `quiosque.test.js` | Unitário (trava do modo quiosque) | 9 | ✅ |
| `useInatividade.test.js` | Unitário (relógio simulado) | 9 | ✅ |
| `MapaDoPonto.test.jsx` | Unitário | 5 | ✅ |
| `AvisoInatividade.test.jsx` | Unitário | 3 | ✅ |
| `modoDev.test.jsx` | Unitário | 3 | ✅ |
| `useDebounce.test.js` | Unitário | 3 | ✅ |
| `TelaDetalheLinha.test.jsx` | Integração (tela com a API simulada) | 30 | ✅ |
| `TelaInicio.test.jsx` | Integração | 25 | ✅ |
| `TelaMapa.test.jsx` | Integração | 7 | ✅ |
| `App.test.jsx` | Integração (navegação) | 5 | ✅ |
| `inatividade.test.jsx` | Integração (`App` + inatividade) | 4 | ✅ |

Cobertura por pasta (linhas): `hooks` 100% · `componentes` 98,6% · `telas` 94,0% · `servicos` 89,9%. Todas acima das metas do plano (80% para `servicos` e `hooks`, 70% para `telas` e `componentes`), que quebram o CI se não forem atingidas.

### 2.3 Aceitação ponta a ponta (Playwright)

O build de produção é servido pelo backend real, contra a SPTrans simulada com as respostas reais do spike #54, no Chromium. **28 de 28 cenários aprovados** em 11,9 s. Os cenários estão em `frontend/e2e/us01-us04.spec.js` e `us05-us08.spec.js`, e cada nome traz o ID do critério. A suíte roda no CI no job "Aceitação E2E (Playwright)".

## 3. Status de cada critério de aceitação (matriz do [plano de testes](plano-de-testes.md#8-matriz-de-rastreabilidade-us--critério--teste))

Legenda: ✅ passou · ☐ pendente · — não se aplica

| Critério | Unit./Integ. | E2E | Manual, ambiente simulado | Manual, API real |
| :--- | :---: | :---: | :---: | :---: |
| 01.1 Linhas do ponto | ✅ | ✅ | ✅ | ✅ |
| 01.2 Sentido de cada linha | ✅ | ✅ | ✅ | ✅ |
| 01.3 Sem ônibus a caminho | ✅ | ✅ | ✅ | ✅ (por linha) |
| 02.1 Teclado virtual | ✅ | ✅ | — | ✅ |
| 02.2 Filtro por número ou destino | ✅ | ✅ | ✅ | ✅ |
| 02.3 Busca sem resultado + limpar | ✅ | ✅ | — | ✅ |
| 02.4 Seleção abre o detalhe | ✅ | ✅ | — | ✅ |
| 03.1 Número, destino e sentido | ✅ | ✅ | — | ✅ |
| 03.2 Paradas + "Você está aqui" | ✅ | ✅ | ✅ | ✅ |
| 03.3 Voltar | ✅ | ✅ | — | ✅ |
| 03.4 Falha no itinerário + nova tentativa | ✅ | ✅ | ✅ | ☐ (exige SPTrans fora c/ backend no ar) |
| 04.1 Retorno por inatividade | ✅ | ✅ | — | ✅ |
| 04.2 Toque reinicia a contagem | ✅ | ✅ | — | ✅ |
| 04.3 Busca apagada | ✅ | ✅ | — | — (coberto pelo E2E) |
| 04.4 Aviso antes do retorno | ✅ | ✅ | — | ✅ |
| 05.1 Posição no mapa | ✅ | ✅ | ✅ | ✅ |
| 05.2 Mapa continua informativo | ✅ | ✅ | ✅ | ☐ (exige rede ou GTFS fora) |
| 06.1 Previsões claras e ordenadas | ✅ | ✅ | ✅ | ✅ |
| 06.2 Atualização contínua | ✅ | ✅ | ✅ | ✅ |
| 06.3 "Sem previsão" não é erro | ✅ | ✅ | ✅ | ✅ |
| 07.1 Horário da atualização | ✅ | ✅ | ✅ | ✅ |
| 07.2 Dado desatualizado sinalizado | ✅ | ✅ | ✅ | ✅ |
| 08.1 Cobertura das falhas | ✅ | ✅ | ✅ | ✅ (parcial: backend parado) |
| 08.2 Mensagens sem termos técnicos | ✅ | ✅ | — | ✅ (grupo; leitura externa pendente) |
| 08.3 "Tentar novamente" | ✅ | ✅ | ✅ | ✅ |
| 08.4 Dado anterior mantido | ✅ | ✅ | ✅ | ✅ |
| 08.5 Erro padronizado | ✅ | ✅ | ✅ | — (coberto em integ./E2E) |

**Todos os critérios das US01 a US08 passaram nos testes automatizados (unitários, de integração e E2E).** Na passagem manual com a API Olho Vivo real (coluna B do roteiro, em 29/11/2026), **23 critérios foram aprovados e nenhum foi reprovado**; os outros 4 (`03.4`, `05.2`, `04.3` e `08.5`) ficaram cobertos pela coluna A e pelos testes automatizados.

## 4. Defeitos encontrados e correções

| # | Defeito | Encontrado por | Gravidade | Correção | Situação |
| :--- | :--- | :--- | :--- | :--- | :--- |
| D1 | Tela inicial mostrava um local inventado do protótipo ("Av. Paulista, 1578" e "Parada MASP") | Validação do MVP (ISS-23) | Crítico | PR #114 + teste de regressão | Corrigido |
| D2 | "Você está aqui" caía em qualquer parada com "MASP" no nome | Validação do MVP | Crítico | PR #114 + teste | Corrigido |
| D3 | Dados de mock iam no bundle de produção | Validação do MVP | Alto | PR #114 (carregamento sob demanda) | Corrigido |
| D4 | Log de uso gravava falha atendida pelo cache como `sucesso` e a parada da resposta da SPTrans | Validação do MVP | Baixo | PR #115 (#112) + testes | Corrigido |
| D5 | "Você está aqui" na primeira parada quando o totem não está no itinerário | Validação do MVP | Médio | PR #116 (#113) + teste | Corrigido |
| D6 | Detalhe exibia tarifa, horário de funcionamento, intervalo e acessibilidade que nenhuma fonte fornece | Varredura de refatoração (ISS-33) | Médio | PR #119 + testes | Corrigido |
| D7 | Dois testes de serviço **nunca rodavam** (arquivo `teste_*.py` fora do padrão do pytest) | Varredura de refatoração | Médio (falsa sensação de cobertura) | PR #119 (171 → 173 testes) | Corrigido |
| D8 | Linha do GTFS sem previsão era trocada por outra linha da SPTrans (8000-10 virava 8000-1; 702C-10 sumia) | **Testes E2E (Playwright)** | Alto | PR #121 (#120) + teste de regressão | Corrigido |
| D9 | Timeout do frontend (10 s) menor que o pior caso do backend: o cache desatualizado nunca chegava à tela | Revisão do PR #106 | Médio | Commit `5fd1b84` (timeout de 30 s) | Corrigido |
| D10 | Detalhe abre no topo do itinerário: em linhas longas o "Você está aqui" e o próximo ônibus exigem rolar a tela | Coluna B do roteiro (API real) | Baixo | — | Aberto |
| D11 | "Atualizado em : 16:38" com espaço antes dos dois-pontos no cartão do ponto | Coluna B do roteiro | Cosmético | — | Aberto |
| D12 | Paradas do GTFS com nome genérico ("Parada 1") ou número zero | Coluna B do roteiro | Baixo | Dado da SPTrans, fora do código | Registrado |

Os nove defeitos encontrados antes da entrega (D1 a D9) foram corrigidos. A coluna B achou três de gravidade baixa (D10 a D12), que não reprovam nenhum critério.

## 5. Pendências

| Pendência | Motivo | Próximo passo | Issue |
| :--- | :--- | :--- | :--- |
| ~~Teste de contrato com a API real~~ | Na manhã de 29/11/2026, a API Olho Vivo respondeu **HTTP 403 da Cloudflare** a partir de uma das máquinas de desenvolvimento, até em `/Linha/Buscar` sem token (bloqueio de rede) | **Resolvido em 29/11/2026, de outra rede:** `pytest -m integration -v` passou nos 4 testes | #76 (ISS-29.4) |
| ~~Passagem manual com a API real (coluna B do roteiro)~~ | Mesmo bloqueio | **Resolvido em 29/11/2026:** [roteiro](roteiro-validacao-mvp.md), coluna B, executado com a API real; dois critérios dependem de derrubar a SPTrans com o backend no ar e ficaram cobertos só pela coluna A | #74 (ISS-23.2) |
| Clareza das mensagens lida por alguém de fora do grupo | Depende de uma pessoa externa | Pedir a leitura do [catálogo de erros](../produto/catalogo-erros.md) | ISS-20.1 |

## 6. Análise

- **Pirâmide equilibrada.** São 226 testes unitários (138 + 88), 111 de integração (40 + 71) e 28 de aceitação. Os testes rápidos e determinísticos, que levam menos de 10 s no total, protegem as regras de negócio, e os testes no navegador confirmam que as partes funcionam juntas.
- **O que mais encontrou defeitos:**
  - a **validação ponta a ponta** encontrou D1 a D5;
  - a **varredura de refatoração** encontrou D6 e D7;
  - o **Playwright** encontrou D8.

  D8 passava em todos os testes unitários, porque os mocks devolviam só a linha certa. Ele só apareceu quando a SPTrans simulada passou a responder como a busca aproximada real.
- **Simulador com respostas reais e validação ao vivo.** Gravar as respostas da Olho Vivo no spike (#54) e reaproveitá-las nos três níveis foi o que permitiu testar todos os tipos de falha sem depender da rede — inclusive contornando o bloqueio 403 da Cloudflare durante o desenvolvimento. Em 29/11/2026, de outra rede, o teste de contrato (4 de 4) e a coluna B do roteiro confirmaram a aderência à API real.
- **Riscos residuais:**
  - o bloqueio 403 da Cloudflare depende do IP/rede de origem (mitigado por cache, fallback e plano B com a SPTrans simulada; ver [plano de manutenção](../produto/manutencao-e-evolucao.md#5-riscos-conhecidos));
  - a cobertura de ramos do frontend (82,7%) é menor que a de linhas, principalmente nos fallbacks visuais da `TelaDetalheLinha`, apontada como dívida técnica no [relatório de refatorações](relatorio-de-refatoracoes.md#4-dívida-técnica-restante-para-as-próximas-iterações).

## 7. Como reproduzir

```bash
cd backend && pytest --cov --junitxml=pytest.xml          # 178 testes, 97%
cd backend && pytest -m integration -v                     # contrato real (precisa de SPTRANS_TOKEN e rede liberada)
cd frontend && npm run test:cobertura                      # 190 testes, 94,7%
cd frontend && PYTHON=../backend/.venv/bin/python npm run test:e2e   # 28 cenários
```

## 8. Atualização de 02/12/2026: nova interface do totem

A nova interface do totem (PR #128) mudou a tela inicial e o detalhe da linha e trouxe código novo: a lista que gira na tela inicial, o arraste para rolar e a cor de cada linha pela área da SPTrans. Os testes foram ajustados à tela nova e ganharam arquivos para essas partes. O backend e a suíte de aceitação não mudaram.

| Nível | Ferramenta | Testes | Aprovados | Cobertura |
| :--- | :--- | ---: | ---: | :--- |
| Unitário (backend) | pytest | 138 | 138 | |
| Integração (backend) | pytest | 40 | 40 | |
| **Total backend** | pytest | **178** | **178** | **97%** das linhas de `app/` |
| Unitário (frontend) | Vitest | 115 | 115 | |
| Integração (frontend) | Vitest | 75 | 75 | |
| **Total frontend** | Vitest | **190** | **190** | **94,7%** das linhas de `src/` (84,8% ramos · 92,1% funções) |
| **Aceitação ponta a ponta** | Playwright | **28** | **28** | |

**396 testes automatizados aprovados de 396** nos níveis que rodam no CI (178 + 190 + 28): 253 unitários, 115 de integração e 28 de aceitação.

| Arquivo | Nível | Antes | Agora | O que mudou |
| :--- | :--- | ---: | ---: | :--- |
| `ListaCiclica.test.jsx` | Unitário | | 11 | Novo: giro pelas setas, pela roda do mouse e pelo arraste, volta automática ao primeiro item e clique ignorado depois de arrastar |
| `coresLinha.test.js` | Unitário | | 11 | Novo: cor de cada linha pela área da SPTrans |
| `useArrastarParaRolar.test.jsx` | Unitário | | 4 | Novo: arraste com o mouse, limiar de movimento e ponteiros ignorados |
| `componentes.test.jsx` | Unitário | 19 | 20 | Um teste a mais |
| `TelaInicio.test.jsx` | Integração | 25 | 28 | Ajustado à lista nova da tela inicial |
| `TelaDetalheLinha.test.jsx` | Integração | 30 | 31 | Ajustado ao novo cabeçalho do detalhe |

Cobertura por pasta (linhas): `hooks` 100% · `componentes` 98,2% · `telas` 94,3% · `servicos` 90,3%. O cenário 06.1 do Playwright foi ajustado porque a tela nova mostra no máximo três ônibus e o próximo aparece só em minutos.
