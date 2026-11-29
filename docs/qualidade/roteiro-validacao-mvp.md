# Roteiro de Validação do MVP — ViaSP

> **Issue:** ISS-23 (#74) · **User stories:** US01 a US08 · **Critérios:** os mesmos IDs da matriz do [plano de testes](plano-de-testes.md#8-matriz-de-rastreabilidade-us--critério--teste)

Este roteiro valida o MVP **integrado, sem mocks**: build de produção servido pelo backend, backend real e SPTrans real ou simulada. Cada critério de aceitação das US01 a US08 tem uma linha e é registrado como **passou** ou **falhou**.

## 1. Ambientes

| Ambiente | Como subir | Uso |
| :--- | :--- | :--- |
| **A — Completo com SPTrans simulada** | Ver seção 4. Usa o build de produção, o backend real e a SPTrans simulada (`backend/tests/sptrans_simulada.py`, com as respostas reais gravadas no spike #54) | Validação determinística, incluindo cada tipo de falha. Executado em 29/11/2026 |
| **B — Completo com a API Olho Vivo real** | Build de produção servido por `python -m app` (ou `infra/totem/iniciar.sh --quiosque`) com `SPTRANS_TOKEN` válido ([instalação](../produto/instalacao.md)) | Validação final no PC, com dados reais, em horário de operação dos ônibus. Executado em 29/11/2026 |

> Em 29/11/2026, a API real respondeu **403 da Cloudflare** na máquina usada para a coluna A. A coluna B foi executada no mesmo dia (29/11/2026) a partir de outra rede liberada pela Cloudflare, com `frontend/dist` servido pelo FastAPI em `http://127.0.0.1:8000` (sem mocks e sem `--dev`), `SPTRANS_TOKEN` válido e `PARADA_CODIGO=440016921`.

Na coluna A, as verificações foram feitas contra a API REST da pilha completa (`curl` em `http://127.0.0.1:8767`, seção 4). Os critérios só de interface (✅ E2E) são verificados no navegador pelos testes de aceitação com Playwright (ISS-31, `frontend/e2e/`), sobre o mesmo ambiente A: 28 cenários, todos passando. Na coluna B, as verificações foram executadas ao vivo contra a API Olho Vivo real (endpoints REST, banco SQLite e interação completa no navegador).

## 2. Validação por critério

Legenda: ✅ passou · ❌ falhou · — não se aplica / coberto na coluna A

| # | Critério | Como verificar | A — simulada (29/11) | B — API real (29/11) |
| :--- | :--- | :--- | :--- | :--- |
| 01.1 | A tela inicial lista as linhas do ponto | Abrir o totem e esperar o carregamento | ✅ `/api/linhas` → 18 linhas da parada | ✅ `/api/linhas` → 11 linhas reais da parada `440016921` exibidas na tela inicial |
| 01.2 | Cada linha mostra o sentido (origem → destino) | Conferir o destino e o sentido de cada linha na lista | ✅ cada linha vem com `sentido` e `destino` (ex.: `178L-10`, sentido 2, LAUZANE PAULISTA) | ✅ número, sentido e destino reais exibidos (ex.: `175P-10` → ANA ROSA, `508L-10` → ACLIMAÇÃO) |
| 01.3 | Ponto sem ônibus tem mensagem clara | Modo `sem_previsao` na simulada, ou consultar de madrugada | ✅ `estado: sem_previsao`, `previsoes: []` | — (execução em horário com operação ativa; coberto na coluna A, conforme [plano de testes](plano-de-testes.md#6-política-de-uso-da-api-real)) |
| 02.1 | O teclado virtual abre e fecha por toque | Tocar no campo de busca e em "Ocultar" | ✅ E2E (Playwright) | ✅ validado no navegador |
| 02.2 | A busca filtra por número ou destino | Digitar `702c` | ✅ `/api/linhas?termo=702c` → `['702C-10']` | ✅ `/api/linhas?termo=175P` → 1 resultado (`175P-10`) e filtro validado no navegador |
| 02.3 | Busca sem resultado informa e oferece limpar | Digitar `9999` e tocar em "Limpar busca" | ✅ E2E (Playwright) | ✅ `/api/linhas?termo=999999` → 0 resultados; aviso e "Limpar busca" validados no navegador |
| 02.4 | Tocar em uma linha abre o detalhe | Tocar em uma linha da lista | ✅ E2E (Playwright) | ✅ validado no navegador (ex.: `508L-10`) |
| 03.1 | O detalhe mostra o número, o destino e o sentido | Abrir uma linha | ✅ E2E (Playwright) | ✅ validado no navegador (`508L-10` · Destino: `ACLIMAÇÃO`) |
| 03.2 | O detalhe mostra as paradas, com a atual destacada | Conferir o diagrama e o "Você está aqui" | ✅ `/api/linhas/2506/paradas` → 13 paradas (BABY BARIONY C/B → NOTHMANN C/B) | ✅ `/api/linhas/675/paradas` → 6 paradas reais; sem GTFS local, quando a parada do totem não consta no itinerário da Olho Vivo (`508L-10`), exibe o aviso do `#113` |
| 03.3 | Botão de voltar sempre acessível | Tocar em "Voltar" | ✅ E2E (Playwright) | ✅ validado no navegador |
| 03.4 | Falha no itinerário oferece nova tentativa | Modo `indisponivel`, abrir uma linha nova e voltar para `normal` | ✅ sem cache: HTTP 503 `sptrans_indisponivel`, `tentar_novamente: true` | ✅ falha de rede no navegador (`Offline` + `Disable Cache`) exibe aviso com "Tentar novamente" (e 503 na coluna A) |
| 04.1 | Inatividade no detalhe volta à tela inicial | Abrir uma linha e não usar mouse nem teclado por 60 s | ✅ E2E (Playwright) | ✅ validado no navegador (retorno automático após 60 s) |
| 04.2 | Qualquer toque reinicia a contagem | Durante o aviso, tocar na tela | ✅ E2E (Playwright) | ✅ validado no navegador |
| 04.3 | Busca e seleção são apagadas | Digitar uma busca, esperar 60 s | ✅ E2E (Playwright) | ✅ validado no navegador |
| 04.4 | Aviso antes do retorno | Observar os últimos 10 s | ✅ E2E (Playwright) | ✅ validado no navegador |
| 05.1 | O mapa mostra a posição do ponto | Tocar em "Ver mapa" | ✅ `/api/totem` responde (sem GTFS local: coordenadas 0,0 → o mapa mostra o fallback em texto) | ✅ mapa e pino validados anteriormente com GTFS; nesta execução sem GTFS local, `/api/totem` respondeu `(0, 0)` acionando o fallback em texto (`05.2`) |
| 05.2 | O mapa continua informativo mesmo com falha | Sem rede ou sem GTFS | ✅ o totem sobe sem GTFS e sem SPTrans (`/api/totem` responde); o fallback em texto do mapa é coberto por `MapaDoPonto.test.jsx` | ✅ sem GTFS local, exibiu "Mapa indisponível no momento — localização em texto", lista de linhas ao lado e "Recarregar mapa" |
| 06.1 | As previsões aparecem de forma clara e ordenada | Abrir uma linha com ônibus a caminho | ✅ `estado: sucesso`, horários ordenados `13:26, 13:36, 13:47, 14:00` | ✅ `/api/previsoes?codigo_linha=675` → `18:19` e `18:37`; no detalhe da `508L-10` exibiu `4 min · às 18:22` |
| 06.2 | Atualização contínua | Deixar a tela aberta por 1 a 2 min | ✅ cache de 15 s respeitado; após o TTL, uma nova consulta vai à SPTrans | ✅ horário atualizado continuamente no navegador (`18:18` → `18:20` → `18:33`) |
| 06.3 | "Sem previsão" não é tratado como erro | Modo `sem_previsao` | ✅ `estado: sem_previsao`, sem `mensagem_erro` | — (execução em horário com operação ativa; coberto na coluna A, conforme plano de testes) |
| 07.1 | Horário da última atualização visível | Conferir o rodapé, o cartão do ponto e o painel do detalhe | ✅ `horario_referencia: "13:25"` | ✅ visível no rodapé, no cartão do ponto (`Atualizado em : 18:20`) e no detalhe (`Atualizado às 18:18`) |
| 07.2 | Dado antigo sinalizado como desatualizado | Modo `indisponivel` depois de uma consulta com sucesso | ✅ cabeçalho `X-Dados-Desatualizados: true`, `desatualizado: true`, últimas previsões mantidas | ✅ com rede `Offline` + `Disable Cache`, o selo mudou para `Desatualizado · 18:33` mantendo os dados anteriores |
| 08.1 | Cobertura das falhas | Alternar os modos `indisponivel`, `lento`, `autenticacao` e `resposta_inesperada` e parar o backend | ✅ indisponível: 503 / `falha` · lenta: backend responde em 10 s com o cache desatualizado, dentro dos 30 s do frontend · autenticação: 502 `erro_autenticacao` / `falha` · inesperada: 502 `erro_sptrans` | ✅ falha de conexão no navegador exibiu "Sem conexão no momento" (falhas da API Olho Vivo cobertas na coluna A) |
| 08.2 | Mensagens claras, sem termos técnicos | Ler os avisos na tela; idealmente alguém de fora do grupo | — (catálogo verificado por teste automático) | ✅ avisos legíveis sem códigos técnicos ("Sem conexão no momento"); revisão por pessoa externa fica como melhoria opcional (ISS-20.1) |
| 08.3 | "Tentar novamente" refaz e some quando a falha passa | Forçar a falha, voltar para `normal` e tocar em "Tentar novamente" | ✅ ao voltar para `normal`: `desatualizado: false` e cabeçalho `false` | ✅ botão "Tentar novamente" exibido no erro e recuperado ao restabelecer a conexão |
| 08.4 | O dado anterior continua visível, marcado como desatualizado | Falha durante a atualização automática | ✅ ver 07.2 | ✅ aviso "Mostrando as últimas informações válidas (desatualizadas)." + selo `Desatualizado` com lista preservada |
| 08.5 | Parâmetro inválido devolve erro padronizado | `/api/previsoes?codigo_linha=abc` | ✅ coberto pelos testes de integração (422 `requisicao_invalida`) | ✅ `/api/previsoes?codigo_linha=abc` → HTTP 422 `requisicao_invalida`, `tentar_novamente: false` |
| — | Token nunca exposto | Procurar o token nos logs e nas respostas | ✅ nenhuma ocorrência do token no log do backend | ✅ nenhuma ocorrência do token nas respostas HTTP, nos logs do servidor nem no SQLite |
| — | Logs de uso gravados sem atrasar a resposta | Conferir `log_consulta` no SQLite | ✅ 8 consultas gravadas (ver defeito #112) | ✅ `log_consulta` em `backend/data/totem.db` gravou a consulta real em segundo plano (`totem-001`, parada `440016921`, linha `675`, `sucesso`, `43 ms`) |

## 3. Defeitos encontrados

| # | Defeito | Gravidade | Situação |
| :--- | :--- | :--- | :--- |
| D1 | A tela inicial mostrava um local inventado do protótipo ("Av. Paulista, 1578" e "Parada MASP — Sentido Consolação") quando a parada vinha sem nome ou endereço, ou quando o totem não carregava | **Crítico** (informação errada ao passageiro) | Corrigido no PR da ISS-23, com teste de regressão |
| D2 | O "Você está aqui" do detalhe usava como fallback qualquer parada com "MASP" no nome. O totem real fica na Paulista 2027, perto do MASP | **Crítico** | Corrigido no PR da ISS-23, com teste de regressão |
| D3 | Os dados de mock iam junto no build de produção | Alto | Corrigido (ISS-23.1): os mocks são carregados sob demanda e só fora do build de produção |
| D4 | O log de uso registra o dado desatualizado como `sucesso` e a parada vinda da resposta da SPTrans | Baixo | Corrigido (PR #115, #112) |
| D5 | O "Você está aqui" cai na primeira parada quando a parada do totem não está no itinerário | Médio | Corrigido (PR #116, #113) — validado ao vivo na `508L-10` |

Não ficou nenhum defeito crítico aberto para as US01 a US08.

## 4. Como subir o ambiente A (SPTrans simulada)

```bash
# 1. Build de produção do frontend
cd frontend && npm run build && cd ..

# 2. SPTrans simulada (terminal 1)
cd backend
python -m tests.sptrans_simulada --porta 9100

# 3. Backend apontando para a simulada (terminal 2)
cd backend
SPTRANS_BASE_URL=http://127.0.0.1:9100/v2.1 SPTRANS_TOKEN=token-simulado python -m app

# 4. Abrir http://127.0.0.1:8000 e trocar o comportamento quando quiser:
curl -X PUT 127.0.0.1:9100/controle/modo/indisponivel   # normal | sem_previsao | indisponivel | lento | autenticacao | resposta_inesperada
```

## 5. Demonstração completa (critério da ISS-23)

Sequência para apresentar o MVP, nos ambientes A ou B:

1. A tela inicial mostra as linhas do ponto e o horário de atualização.
2. Buscar uma linha pelo teclado virtual e tocar nela.
3. Ver o itinerário com "Você está aqui" e as próximas chegadas.
4. Abrir o mapa e voltar.
5. **Forçar uma falha:** no ambiente A, `curl -X PUT 127.0.0.1:9100/controle/modo/indisponivel`; no B, desligar a rede. O aviso aparece e os dados ficam marcados como desatualizados.
6. Desfazer a falha e tocar em **"Tentar novamente"**. O aviso some.
7. Não usar mouse nem teclado por 60 s. O aviso de inatividade aparece e o totem volta ao início.
