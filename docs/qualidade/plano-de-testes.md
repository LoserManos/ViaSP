# Plano de Testes — ViaSP

> **Issue:** ISS-28 (#75) · **Épico:** Qualidade, testes e documentação da Entrega 3 (#51)
> **User stories cobertas:** US01 a US08 (MVP). As US09 a US15 estão fora do escopo deste incremento.

Este documento define o que será testado, em quais níveis, com quais ferramentas, ambientes e dados, e quais são os critérios de saída para considerar o MVP pronto para a Entrega 3. Os resultados das execuções são registrados no relatório de testes (ISS-32, #79).

---

## 1. Escopo

**Dentro do escopo**

- Backend FastAPI (`backend/app`): domínio, `ClienteSPTrans`, `ServicoConsulta` (incluindo cache e fallback), persistência (logs e paradas do GTFS) e rotas REST do contrato (`docs/produto/api.md`).
- Frontend React (`frontend/src`): telas Início, Detalhe da Linha e Mapa, componentes (teclado virtual, avisos de erro e de inatividade, item de linha), hooks e cliente da API.
- Fluxo ponta a ponta do totem: consultar linhas, buscar, ver itinerário, ver previsões, falha com nova tentativa e retorno por inatividade.

**Fora do escopo**

- Acessibilidade por voz, alto contraste e rotas multimodais (US09 a US15).
- Desempenho e carga da API da SPTrans (fora do nosso controle). Só verificamos que o backend protege a API com cache (ISS-11).
- Compatibilidade com navegadores além do Chromium usado no modo quiosque (ISS-22).

---

## 2. Níveis de teste

| Nível | O que verifica | Ferramenta | Onde roda |
| :--- | :--- | :--- | :--- |
| **Unitário** | Regras do domínio, parsing das respostas da SPTrans, cache e TTL, normalização de erros, hooks e componentes isolados | pytest + pytest-asyncio · Vitest + Testing Library | Local e CI |
| **Integração** | Rotas REST com `TestClient` e SPTrans simulada (httpx `MockTransport` com as fixtures); telas com a API simulada (`vi.mock`/modo mock) | pytest (`TestClient`) · Vitest | Local e CI |
| **Contrato com a API real** | O `ClienteSPTrans` continua entendendo as respostas atuais da Olho Vivo | pytest com `@pytest.mark.integration` | Só local, manualmente, com token (fora do CI) |
| **Aceitação automatizada** | Cenários Dado/Quando/Então das US01 a US08 no navegador, com backend de teste e SPTrans simulada | Playwright | Local e CI (job `aceitacao-e2e`) |
| **Aceitação manual** | Cada critério das US01 a US08 executado no ambiente completo, com a API real, incluindo a tela touch do totem | Roteiro de validação (ISS-23.2) | Totem ou ambiente completo |

A pirâmide é intencional: a maior parte da confiança vem de testes unitários e de integração rápidos e determinísticos. O Playwright e o roteiro manual confirmam que as partes funcionam juntas.

---

## 3. Ferramentas

| Ferramenta | Uso |
| :--- | :--- |
| **pytest**, **pytest-asyncio** | Testes do backend (`backend/tests`), com `asyncio_mode = auto` |
| **pytest-cov** | Medição de cobertura do backend, publicada no CI (ISS-29.1) |
| **httpx `MockTransport`** | Simula as respostas da SPTrans no `ClienteSPTrans`, usando as fixtures reais |
| **FastAPI `TestClient`** | Testes de integração das rotas `/api/*` |
| **Ruff** | Lint do backend (bloqueia o CI) |
| **Vitest** + **Testing Library** + **jsdom** | Testes de componentes, hooks e telas (`frontend/tests`) |
| **@vitest/coverage-v8** | Cobertura do frontend, publicada no CI (ISS-30) |
| **ESLint** + **Prettier** | Lint e formatação do frontend (bloqueiam o CI) |
| **Playwright** | Testes de aceitação ponta a ponta (ISS-31) |
| **GitHub Actions** (`.github/workflows/ci.yml`) | Executa lint e testes de backend e frontend, além do build, em todo PR |

---

## 4. Ambientes

| Ambiente | Backend | SPTrans | Frontend | Uso |
| :--- | :--- | :--- | :--- | :--- |
| **Unitário/CI** | Em memória (`TestClient`), SQLite temporário (`tmp_path`) | Simulada com fixtures | jsdom, API mockada | Todo PR |
| **Desenvolvimento** | `python -m app --dev` | Real (token no `.env`) ou indisponível | `npm run dev` (com `VITE_USAR_MOCKS=true` para rodar sem backend) | Desenvolvimento diário |
| **Aceitação automatizada** | Backend de teste com SPTrans simulada | Simulada (determinística) | Build de produção | Playwright (ISS-31) |
| **Totem / completo** | Build servido pelo FastAPI (ISS-22) | Real | Chromium em modo quiosque | Roteiro manual (ISS-23) e demonstração |

---

## 5. Dados de teste

- **Fixtures reais da Olho Vivo** em `backend/tests/fixtures/`, capturadas no spike da ISS-03 (#54): `linha_buscar.json`, `parada_buscar.json`, `paradas_por_linha.json`, `previsao_parada.json`, `previsao_parada_nula.json`, `previsao_gps_vazio.json`, `erro_autenticacao.json` e `log_madrugada.txt`. São a base para os testes de parsing e para a SPTrans simulada.
- **GTFS reduzido** em `backend/tests/fixtures/gtfs/stops.txt`, para os testes do `RepositorioParadas`.
- **Mocks do contrato no frontend** em `frontend/src/mocks/dadosMock.js`, no mesmo formato de `docs/produto/api.md`. São usados nos testes de telas e no modo mock.
- **Erros simulados:** cada código do catálogo (`docs/produto/catalogo-erros.md`) é gerado com `criarErroCatalogo` nos testes do frontend e por exceções do cliente nos testes do backend.
- **Tempo controlado:** relógio injetável no `ServicoConsulta` (TTL do cache) e `vi.useFakeTimers()` no frontend (polling, contagem regressiva e inatividade).

Nenhum dado de teste contém o token da SPTrans. Há um teste dedicado (`test_registrar_consulta_nunca_grava_token_no_banco`) que garante que o token também não vai para o banco.

---

## 6. Política de uso da API real

1. **Nenhum teste do CI depende de rede ou de token.** Toda chamada à SPTrans nos testes automatizados usa respostas simuladas.
2. **A integração real é verificada por um teste de contrato** marcado com `@pytest.mark.integration` (ISS-29.4). Ele é excluído da execução padrão, roda manualmente com `SPTRANS_TOKEN` definido (`pytest -m integration`) e tem cada execução registrada no relatório de testes como evidência da integração.
3. **Quando a API real mudar de formato**, a resposta nova é salva como fixture e os testes de parsing são atualizados, mantendo os testes determinísticos.
4. **A validação manual (ISS-23) usa a API real** em horário com ônibus circulando. O caso de madrugada (sem veículos) é coberto pelas fixtures `previsao_gps_vazio.json` e `log_madrugada.txt`.

---

## 7. Metas de cobertura e critérios

### 7.1 Metas de cobertura

| Módulo | Meta | Medição atual (28/11/2026, após a ISS-29 e a ISS-30) |
| :--- | :--- | :--- |
| Backend — `app/dominio` | ≥ 80% | 100% |
| Backend — `app/servicos` | ≥ 80% | 94% (`cliente_sptrans` 96%, `servico_consulta` 90%) |
| Backend — total (`app`) | ≥ 80% (bloqueia o CI via `fail_under`) | 96% |
| Backend — `app/persistencia/repositorio_paradas.py` | ≥ 80% | 100% (era 56%) |
| Frontend — `src/servicos` e `src/hooks` | ≥ 80% (bloqueia o CI via `thresholds`) | 90% (`servicos`) · 100% (`hooks`) |
| Frontend — telas e componentes | ≥ 70% (bloqueia o CI via `thresholds`) | 94% (`telas`) · 99% (`componentes`) · total 93% |

A meta é um piso, não um alvo. Cobertura sem asserções relevantes não conta. Na revisão do PR, o mais importante é que cada critério de aceitação tenha um teste (seção 8).

### 7.2 Critérios de entrada (para iniciar a aceitação)

- CI verde na `main`, com lint e testes de backend e frontend.
- Funcionalidades das US01 a US08 mergeadas, ou seja, as issues #63 a #73 fechadas.
- Build de produção sem mocks (ISS-23.1).

### 7.3 Critérios de saída (MVP pronto para a Entrega 3)

- Todos os testes automatizados passando no CI.
- Metas de cobertura da seção 7.1 atingidas ou com desvio justificado no relatório de testes.
- Todo critério de aceitação da seção 8 com pelo menos um teste automatizado **e** executado no roteiro manual com resultado "passou".
- Nenhum bug crítico aberto para as US01 a US08 (label `bug`).
- Teste de contrato com a API real executado ao menos uma vez com sucesso e registrado.

---

## 8. Matriz de rastreabilidade (US → critério → teste)

Legenda: ✅ teste existente · 🔲 planejado (issue indicada) · **M** roteiro manual (ISS-23.2) · **E2E** Playwright (ISS-31): `frontend/e2e/us01-us04.spec.js` e `us05-us08.spec.js`, com o ID do critério no nome de cada teste

### US01 — Linhas disponíveis no ponto e seus sentidos

| # | Critério | Testes |
| :--- | :--- | :--- |
| 01.1 | Na tela inicial, o sistema exibe a lista das linhas do ponto | ✅ `TelaInicio.test.jsx` › "exibe as linhas com tempo estimado e navega ao selecionar" · ✅ `App.test.jsx` › "inicia na Tela Inicial exibindo a saudação e a lista de linhas" · ✅ `test_servico_consulta.py::test_buscar_linhas_sem_termo_retorna_todas`, `test_buscar_linhas_hibrido_gtfs_com_previsao_e_sem_previsao` · ✅ `test_cliente_sptrans.py::test_buscar_linhas_com_previsao_usa_previsao_parada` · ✅ E2E `US01` · **M** |
| 01.2 | Cada linha mostra o seu sentido (origem → destino) | ✅ `componentes.test.jsx` › "mostra número, destino e sentido da linha", "exibe origem → destino mesmo quando linha.sentido for um número" · ✅ E2E `US01` · **M** |
| 01.3 | Ponto sem linhas ou sem ônibus a caminho tem mensagem clara | ✅ `TelaInicio.test.jsx` › "sem busca, avisa que não há ônibus a caminho do ponto agora quando lista for vazia" · ✅ `test_cliente_sptrans.py::test_buscar_linhas_com_previsao_sem_dados_retorna_vazio` |

### US02 — Busca rápida e seleção por toque ou teclado virtual

| # | Critério | Testes |
| :--- | :--- | :--- |
| 02.1 | O teclado virtual abre e fecha por toque | ✅ `TelaInicio.test.jsx` › "abre e fecha o teclado virtual através do botão de alternância e foco no input" · ✅ `TecladoVirtual.test.jsx` (9 testes de teclas e ações) · ✅ E2E `US02` |
| 02.2 | Digitar filtra as linhas por número ou destino, sem acento e sem diferenciar maiúsculas | ✅ `TelaInicio.test.jsx` › "permite digitar, apagar e limpar busca via teclado virtual" · ✅ `test_servico_consulta.py::test_buscar_linhas_filtro_por_numero`, `test_buscar_linhas_filtro_ignora_acentos_e_maiusculas` · ✅ `api.test.js` › "listarLinhas filtra corretamente por número ou destino" · ✅ `useDebounce.test.js` · ✅ E2E `US02` · **M** |
| 02.3 | Busca sem resultado informa e oferece limpar | ✅ `TelaInicio.test.jsx` › "com busca, diz que nenhuma linha foi encontrada e oferece limpar" · ✅ `test_servico_consulta.py::test_buscar_linhas_termo_sem_resultado_retorna_lista_vazia` |
| 02.4 | Tocar em uma linha a seleciona e abre o detalhe | ✅ `TelaInicio.test.jsx` › "fecha o teclado virtual e navega ao selecionar uma linha" · ✅ `App.test.jsx` › "navega para a Tela de Detalhes ao tocar em uma linha…" · ✅ E2E `US02` · **M** |

### US03 — Itinerário simplificado, destino e paradas principais

| # | Critério | Testes |
| :--- | :--- | :--- |
| 03.1 | O detalhe mostra o número da linha, o destino final e o sentido | ✅ `TelaDetalheLinha.test.jsx` › "renderiza o cabeçalho com número, destino final e sentido da linha" · ✅ E2E `US03` · **M** |
| 03.2 | O detalhe mostra as paradas da rota, com a parada atual destacada | ✅ `TelaDetalheLinha.test.jsx` › "carrega dinamicamente as paradas da linha…", "exibe o diagrama interativo do itinerário com indicação da parada atual", "exibe todas as paradas da linha no diagrama e localiza o totem por código" · ✅ `test_api.py::test_listar_paradas_da_linha_retorna_todas_e_enriquece_gtfs` · ✅ `test_servico_consulta.py::test_consultar_paradas_*` (amostragem, limites e fixture real) · ✅ E2E `US03` · **M** |
| 03.3 | Há um botão de voltar sempre acessível | ✅ `TelaDetalheLinha.test.jsx` › "exibe o botão grande de voltar e dispara aoVoltar quando clicado" · ✅ `App.test.jsx` (navegação) |
| 03.4 | Falha ao carregar o itinerário oferece nova tentativa | ✅ `TelaDetalheLinha.test.jsx` › "US03/US08: falha ao carregar o itinerário mostra aviso e \"Tentar novamente\" recarrega as paradas", "US03: falha que não permite nova tentativa no itinerário não oferece o botão" |

### US04 — Retorno automático à tela inicial por inatividade

| # | Critério | Testes |
| :--- | :--- | :--- |
| 04.1 | Com o detalhe de uma busca anterior na tela, após o tempo de inatividade, o totem volta à tela inicial | 🔲 `inatividade.test.jsx` › "avisa antes e volta à tela inicial…" (PR #107) · ✅ E2E `US04` · **M** |
| 04.2 | Qualquer toque reinicia a contagem | 🔲 `useInatividade.test.js` › "reinicia a contagem com o evento %s" (PR #107) |
| 04.3 | A busca digitada e a linha selecionada são apagadas | 🔲 `inatividade.test.jsx` › "apaga a busca digitada ao voltar por inatividade" (PR #107) · **M** |
| 04.4 | Um aviso aparece antes do retorno | 🔲 `useInatividade.test.js` › "entra em aviso nos últimos segundos…" · `inatividade.test.jsx` › "\"Continuar aqui\" cancela o retorno…" (PR #107) · **M** |

### US05 — Localização do ponto no mapa

| # | Critério | Testes |
| :--- | :--- | :--- |
| 05.1 | O mapa mostra claramente a posição do ponto | ✅ `MapaDoPonto.test.jsx` › "centra o mapa nas coordenadas de /api/totem…" · ✅ `TelaMapa.test.jsx` › "renderiza o mapa Leaflet real com marcador do totem…" · ✅ `test_api.py::test_totem_usa_dados_do_gtfs` · ✅ E2E `US05` · **M** |
| 05.2 | A informação continua disponível mesmo com falha (exibição contínua) | ✅ `MapaDoPonto.test.jsx` › fallbacks com endereço em texto (falha de tiles, coordenadas 0,0, falha de `/api/totem`) · ✅ `test_api.py::test_totem_sobe_sem_gtfs`, `test_totem_sobe_com_parada_fora_do_gtfs_e_sem_sptrans` |

### US06 — Previsão de chegada dos próximos ônibus

| # | Critério | Testes |
| :--- | :--- | :--- |
| 06.1 | As previsões dos próximos ônibus aparecem de forma clara | ✅ `TelaDetalheLinha.test.jsx` › "carrega e exibe as previsões de chegada dos próximos veículos" · ✅ `TelaInicio.test.jsx` › "calcula e exibe previsões dinâmicas em vez de valores fixos" · ✅ `test_servico_consulta.py::test_consultar_previsoes_sucesso_e_ordenacao` · ✅ `test_cliente_sptrans.py::test_obter_previsoes_com_fixture_real` · ✅ `test_dominio.py::test_calcular_tempo_de_espera_*` · ✅ E2E `US06` · **M** |
| 06.2 | A informação é atualizada continuamente (polling e contagem regressiva) | ✅ `TelaDetalheLinha.test.jsx` › "atualiza as previsões automaticamente via polling periódico", "executa contagem regressiva local…", "mantém contagem regressiva ativa…" · ✅ `TelaInicio.test.jsx` › "atualiza periodicamente as previsões…" · ✅ `test_servico_consulta.py::test_consultar_previsoes_usa_cache_com_ttl_curto_e_relogio_simulado` · **M** |
| 06.3 | Sem ônibus a caminho, o sistema informa "sem previsão" sem tratar como erro | ✅ `TelaDetalheLinha.test.jsx` › "exibe Sem previsão no momento quando a consulta de previsões vier vazia" · ✅ `TelaInicio.test.jsx` › "exibe \"Sem previsão\" sem alerta de erro…" · ✅ `test_cliente_sptrans.py::test_obter_previsoes_sem_veiculos_retorna_estado_sem_previsao` · ✅ E2E `US06` |

### US07 — Horário da última atualização da previsão

| # | Critério | Testes |
| :--- | :--- | :--- |
| 07.1 | O horário da última atualização aparece claramente | ✅ `TelaDetalheLinha.test.jsx` › "exibe o horário de referência da última atualização na interface" · ✅ `TelaInicio.test.jsx` › "atualiza periodicamente as previsões e o horário de atualização" · ✅ E2E `US07` · **M** |
| 07.2 | Dados antigos são sinalizados como desatualizados | ✅ `TelaDetalheLinha.test.jsx` › "exibe alerta de previsão desatualizada quando o payload indicar desatualizado=true", "…quando o tempo sem atualização ultrapassar o limite" · ✅ `test_api.py::test_rotas_expoem_indicador_desatualizado_quando_sptrans_cai` · ✅ `test_servico_consulta.py::test_*_serve_ultimo_resultado_desatualizado_quando_api_cai` · ✅ `api.test.js` › "lê o cabeçalho X-Dados-Desatualizados…" |

### US08 — Falhas, indisponibilidade e nova tentativa

| # | Critério | Testes |
| :--- | :--- | :--- |
| 08.1 | Cobertura das falhas: backend fora do ar, SPTrans indisponível, autenticação, tempo esgotado e sem previsão | ✅ `api.test.js` › "cobre todos os tipos obrigatórios de falha…", "normaliza erro de conexão…", "normaliza erro de timeout…", "propaga erros HTTP 503 (SPTrans) e 502 (autenticação)…", "aborta requisição lenta…" · ✅ `test_api.py::test_erros_da_sptrans_seguem_formato_padrao` · ✅ `test_cliente_sptrans.py::test_autenticar_*`, `test_requisicao_*` · ✅ E2E `US08` · **M** |
| 08.2 | Mensagens claras e sem termos técnicos | ✅ `api.test.js` › "cobre todos os tipos obrigatórios de falha sem termos técnicos nas mensagens" · ✅ `AvisoErro.test.jsx` › "exibe título e mensagem do catálogo para o código %s" · **M** (leitura por alguém fora do grupo, ISS-20.1) |
| 08.3 | "Tentar novamente" refaz a consulta e o aviso some quando a falha passa | ✅ `AvisoErro.test.jsx` › "refaz a chamada quando o usuário toca em \"Tentar novamente\"" · ✅ `TelaInicio.test.jsx` e `TelaDetalheLinha.test.jsx` › "exibe AvisoErro para %s e some ao tentar novamente com sucesso" · ✅ E2E `US08` · **M** |
| 08.4 | Dado anterior continua visível, marcado como desatualizado | ✅ `TelaInicio.test.jsx` › "mantém as linhas anteriores marcadas como desatualizadas se o polling falhar" · ✅ `TelaDetalheLinha.test.jsx` › "mantém a última previsão visível marcada como desatualizada se o polling falhar" · ✅ `test_servico_consulta.py::test_consultar_previsoes_sem_cache_anterior_retorna_estado_falha_e_nao_cacheia_erro` |
| 08.5 | Parâmetros inválidos retornam erro padronizado, sem nova tentativa | ✅ `test_api.py::test_parametro_invalido_retorna_422_no_formato_padrao`, `test_parametro_obrigatorio_ausente_retorna_422` · ✅ `AvisoErro.test.jsx` › "oculta o botão quando o erro não permite nova tentativa" |

### Requisitos não funcionais ligados ao MVP

| Requisito | Testes |
| :--- | :--- |
| Proteção da API externa (cache, chamadas simultâneas, TTL configurável) — ISS-11 | ✅ `test_servico_consulta.py::test_*_usa_cache_*`, `test_*_simultaneas_fazem_uma_chamada` · ✅ `test_api.py::test_ttls_do_cache_sao_configuraveis_por_variavel_de_ambiente` |
| Logs de uso sem dados sensíveis e sem derrubar a resposta — ISS-12 | ✅ `test_banco.py` (5 testes) · ✅ `test_api.py::test_consultar_previsoes_grava_log_em_segundo_plano`, `test_consultar_previsoes_devolve_resposta_mesmo_com_banco_indisponivel` |
| Token da SPTrans nunca exposto em logs, exceções ou banco | ✅ `test_cliente_sptrans.py::test_token_mascarado_em_logs_e_excecoes`, `test_funcao_mascarar_token` · ✅ `test_banco.py::test_registrar_consulta_nunca_grava_token_no_banco` |
| Alvos de toque ≥ 64 px e contraste adequado | ✅ `componentes.test.jsx` › "define alvo de toque mínimo de 64 px nos tokens", "possui paleta de alto contraste…" · **M** (tela touch) |
| Modo quiosque: tela cheia, sem sair da aplicação, volta sozinho após reinício — ISS-22 | ✅ `quiosque.test.js` (9 testes), `test_frontend_estatico.py` (4 testes) · **M** ([roteiro do quiosque](../produto/instalacao.md#6-roteiro-de-teste-manual-do-quiosque-iss-222)) |

---

## 9. Lacunas conhecidas e próximos passos

| Lacuna | Ação | Issue |
| :--- | :--- | :--- |
| ~~Teste de contrato com a API real (`tests/test_contrato_sptrans.py`) ainda sem execução bem-sucedida registrada~~ | Executado em 29/11/2026 de outra rede: 4 testes aprovados ([relatório de testes, seção 5](relatorio-de-testes.md#5-pendências)) | ISS-29.4 (#76) |
| ~~Testes de inatividade ainda não estão na `main`~~ | PR #107 mergeado em 28/11/2026 | ISS-21 (#72) |
| ~~Roteiro manual: falta a coluna com a API real~~ | Coluna B de [`roteiro-validacao-mvp.md`](roteiro-validacao-mvp.md) executada em 29/11/2026 | ISS-23.2 (#74) |

---

## 10. Como executar

```bash
# Backend (na pasta backend/, com o ambiente virtual ativo)
ruff check .
pytest                               # testes unitários e de integração (sem rede)
pytest --cov=app --cov-report=term   # com cobertura (requer pytest-cov)
pytest -m integration                # contrato com a API real (requer SPTRANS_TOKEN; fora do CI)

# Frontend (na pasta frontend/)
npm run lint
npm run format:check
npm test                             # ou npm run test:cobertura
npm run build

# Aceitação ponta a ponta (na pasta frontend/; sobe a SPTrans simulada e o backend sozinho)
npx playwright install chromium      # uma vez
PYTHON=../backend/.venv/bin/python npm run test:e2e
```
