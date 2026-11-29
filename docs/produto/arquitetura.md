# Arquitetura do ViaSP

> **Issue:** ISS-34 (#81). Este documento descreve o sistema **como foi construído** na Entrega 3. A [versão inicial](#8-histórico-da-arquitetura-inicial) previa voz com IA no backend, mas isso ficou fora do MVP.

O ViaSP é um totem de ponto de ônibus. Um navegador em modo quiosque mostra um aplicativo React. O aplicativo conversa com um backend FastAPI na mesma máquina, e o backend consulta a API Olho Vivo da SPTrans, usa o GTFS da SPTrans guardado em SQLite e registra logs de uso.

## 1. Componentes

| Componente | Tecnologia | Onde fica | Responsabilidade |
| :--- | :--- | :--- | :--- |
| **Interface do totem** | React 19 + Vite | `frontend/src` | Telas Início, Detalhe da Linha e Mapa, teclado virtual, avisos de erro e de inatividade, busca por voz no navegador (Web Speech API, quando disponível) |
| Cliente da API | JS (`fetch` + `AbortController`) | `frontend/src/servicos/api.js` | Chamadas a `/api` com timeout de 30 s, leitura do indicador de dado desatualizado, modo mock só fora da produção |
| Catálogo de erros | JS | `frontend/src/servicos/erro.js` | Converte qualquer falha (rede, timeout, HTTP, `estado: falha`) em mensagem simples ([catálogo](catalogo-erros.md)) |
| Trava de quiosque | JS + CSS | `frontend/src/quiosque.js` | No build de produção, bloqueia menu de contexto, seleção, arrastar e zoom |
| **API REST** | FastAPI | `backend/app/api` | Rotas `/api/*` do [contrato](api.md), handlers de erro padronizados, cabeçalho `X-Dados-Desatualizados` |
| Serviço de consulta | Python (asyncio) | `backend/app/servicos/servico_consulta.py` | Regras de negócio: linhas do ponto (GTFS + tempo real), itinerário simplificado, previsões ordenadas, **cache em memória com fallback desatualizado** |
| Cliente SPTrans | httpx (async) | `backend/app/servicos/cliente_sptrans.py` | Autenticação e reautenticação, chamadas à Olho Vivo, conversão do JSON para o domínio, tradução de falhas em exceções, mascaramento do token |
| Domínio | dataclasses | `backend/app/dominio` | `Totem`, `Parada`, `Linha`, `Veiculo`, `PrevisaoChegada`, `ConsultaPrevisao`, `EstadoConsulta` |
| Persistência | SQLite | `backend/app/persistencia` | Paradas, viagens e itinerários do GTFS (`RepositorioParadas`) e logs de uso (`RepositorioLogs`) |
| Arquivos estáticos | FastAPI `StaticFiles` | `backend/app/main.py` | Em produção, serve o build do frontend em `/`, na mesma origem da API |
| **SPTrans Olho Vivo** | API externa | `api.olhovivo.sptrans.com.br/v2.1` | Previsões em tempo real (`/Previsao`, `/Previsao/Parada`), paradas da linha e busca de linhas |
| **GTFS da SPTrans** | Arquivos CSV | `backend/data/gtfs` (fora do git) | Nome, endereço e coordenadas de ~22 mil paradas, mais a malha de linhas e itinerários |
| **OpenStreetMap** | Tiles via Leaflet | navegador | Mapa dos arredores do ponto (US05) |

## 2. Componentes e implantação no totem

```mermaid
flowchart LR
    subgraph Totem["Equipamento do totem (Linux + systemd)"]
        direction LR
        subgraph Sessao["Sessão gráfica (login automático)"]
            Chromium["Chromium --kiosk<br/>abrir-quiosque.sh"]
        end
        subgraph Servico["viasp-backend.service (Restart=always)"]
            API["FastAPI<br/>/api/* + build do React em /"]
            Servico2["ServicoConsulta<br/>(cache em memória)"]
            Cliente["ClienteSPTrans"]
            RepoP["RepositorioParadas"]
            RepoL["RepositorioLogs"]
        end
        DB[("SQLite<br/>data/totem.db")]
        GTFS[["GTFS<br/>data/gtfs"]]
    end
    SP["SPTrans Olho Vivo<br/>(HTTPS)"]
    OSM["OpenStreetMap<br/>(tiles)"]

    Chromium -- "HTTP 127.0.0.1:8000" --> API
    Chromium -- "tiles do mapa" --> OSM
    API --> Servico2
    API --> RepoP
    API -. "BackgroundTasks" .-> RepoL
    Servico2 --> Cliente
    Servico2 --> RepoP
    Cliente -- "token + sessão" --> SP
    RepoP --> DB
    RepoL --> DB
    GTFS -- "importado na 1ª subida" --> RepoP
```

- **Um processo de backend** serve tanto a API quanto o frontend. O navegador só fala com `127.0.0.1:8000` ([ADR-005](decisoes/ADR-005-mesma-origem-e-quiosque.md)).
- **Volta sozinho:** o serviço systemd tem `Restart=always` e o script do quiosque reabre o navegador ([instalação](instalacao.md)).
- **SQLite local** guarda o GTFS importado e os logs. A configuração do totem (token, parada, TTLs) fica no `backend/.env`.

## 3. Fluxo de dados

### 3.1 Consulta de previsões (US06, US07 e US08), com cache, falha e log

```mermaid
sequenceDiagram
    autonumber
    participant U as Passageiro
    participant F as Frontend (TelaDetalheLinha)
    participant R as Rota /api/previsoes
    participant S as ServicoConsulta
    participant C as ClienteSPTrans
    participant SP as SPTrans
    participant L as RepositorioLogs

    U->>F: toca em uma linha
    loop a cada 30 s (polling) ou ao tocar em "Tentar novamente"
        F->>R: GET /api/previsoes?codigo_linha=X (timeout 30 s)
        R->>S: consultar_previsoes(parada do totem, linha)
        alt cache dentro do TTL (15 s)
            S-->>R: consulta em cache (desatualizado=false)
        else cache expirado ou vazio
            S->>C: obter_previsoes(parada, linha)
            C->>SP: GET /Previsao (autentica antes se preciso)
            alt SPTrans responde
                SP-->>C: JSON (hr, p, vs)
                C-->>S: ConsultaPrevisao (sucesso ou sem_previsao)
                S->>S: ordena por tempo de espera e guarda no cache
                S-->>R: consulta atualizada
            else timeout, rede, 5xx, 4xx ou token recusado
                C-->>S: SPTransIndisponivel / ErroSPTrans / ErroAutenticacaoSPTrans
                alt existe consulta anterior em cache
                    S-->>R: última consulta, desatualizado=true + mensagem_erro
                else sem cache
                    S-->>R: estado=falha + mensagem_erro
                end
            end
        end
        R-->>F: 200 JSON + cabeçalho X-Dados-Desatualizados
        R-)L: registrar_consulta (em segundo plano, sem atrasar a resposta)
        alt estado=falha ou desatualizado
            F-->>U: dados anteriores marcados como desatualizados + AvisoErro com "Tentar novamente"
        else sucesso / sem_previsao
            F-->>U: próximas chegadas, contagem regressiva local e horário da última atualização
        end
    end
```

- `/api/previsoes` **nunca responde com erro HTTP** por causa da SPTrans. A falha vem no corpo (`estado: falha`), e o frontend continua exibindo o que tinha.
- Entre uma consulta e outra, a contagem regressiva é calculada no frontend, sem chamar a API.

### 3.2 Linhas do ponto (US01 e US02)

1. `GET /api/linhas?termo=` chama `ServicoConsulta.buscar_linhas`.
2. **Malha completa:** as linhas que atendem a parada vêm do GTFS local (`RepositorioParadas.buscar_linhas_da_parada`).
3. **Tempo real:** a SPTrans é consultada (`/Previsao/Parada`, cache de 60 s), e as linhas com ônibus a caminho ganham previsão e vão para o topo. As demais continuam na lista como "Sem previsão" ([ADR-001](decisoes/ADR-001-linhas-do-ponto.md), seção 7).
4. **Busca:** o termo é filtrado sem acento e sem diferenciar maiúsculas. O frontend aplica debounce de 300 ms enquanto a pessoa digita no teclado virtual.
5. **Desatualizado:** se a SPTrans falhar e houver cache, a lista anterior volta com o cabeçalho `X-Dados-Desatualizados: true`. Sem cache, a lista é montada só com o GTFS.

### 3.3 Itinerário da linha (US03)

1. `GET /api/linhas/{codigo}/paradas?numero=&sentido=&destino=`.
2. Primeiro tenta o **itinerário completo do GTFS** (`RepositorioParadas.buscar_itinerario_linha`), escolhendo a viagem pelo destino e depois pelo sentido ([ADR-002](decisoes/ADR-002-gtfs-local.md)).
3. Se o GTFS não tiver a linha, usa a SPTrans (`/Parada/BuscarParadasPorLinha`, com fallback para `/Previsao/Linha`), com cache de 1 h e amostragem opcional por `limite`. Paradas sem nome são completadas com o GTFS.
4. O frontend desenha o diagrama e marca "Você está aqui" na parada do totem (por código ou nome).

### 3.4 Falhas: do backend até a tela (US08)

| Origem | Backend | Resposta | Frontend (`erro.js`) |
| :--- | :--- | :--- | :--- |
| Timeout ou rede até a SPTrans | `SPTransIndisponivel` | `/previsoes`: 200 `falha` · demais rotas: 503 `sptrans_indisponivel` | "Previsões indisponíveis" + "Tentar novamente" |
| Token recusado ou sessão expirada | `ErroAutenticacaoSPTrans` (depois de uma reautenticação) | 200 `falha` · 502 `erro_autenticacao` | "Serviço temporariamente indisponível" |
| Resposta inesperada (4xx, JSON inválido) | `ErroSPTrans` | 200 `falha` · 502 `erro_sptrans` | "Previsões indisponíveis" |
| Parâmetro inválido | `RequestValidationError` | 422 `requisicao_invalida` | sem botão de nova tentativa |
| Backend fora do ar | — | falha de rede no `fetch` | "Sem conexão no momento" |
| Backend lento (> 30 s) | — | `AbortController` | "A consulta demorou demais" |

O formato padrão dos erros está em [`api.md`](api.md#5-formato-de-erro-padrão-http-4xx-e-5xx) e a decisão em [ADR-004](decisoes/ADR-004-erros-padronizados.md).

## 4. Frontend

```
frontend/src/
  App.jsx                 navegação por estado (início → detalhe → mapa), escala da UI, inatividade
  telas/                  TelaInicio, TelaDetalheLinha, TelaMapa
  componentes/
    base/                 Botao, Cartao, TextoGrande (alvos de toque ≥ 64 px)
    totem/                ItemLinha, TecladoVirtual, MapaDoPonto
    feedback/             AvisoErro, AvisoInatividade
    layout/               CabecalhoTotem, RodapeTotem
    dev/                  SeletorParada (só com `python -m app --dev`)
  hooks/                  useDebounce (busca), useInatividade (US04)
  servicos/               api.js (cliente HTTP), erro.js (catálogo de erros)
  quiosque.js             trava do quiosque no build de produção
  tokens/                 design tokens (cores, tipografia, espaçamento)
  mocks/                  dados fictícios, carregados só em desenvolvimento e nos testes
```

- **Navegação por estado, sem rotas de URL** ([ADR-006](decisoes/ADR-006-navegacao-por-estado.md)): no quiosque não há barra de endereço, e o "voltar" é sempre um botão na tela.
- **Inatividade:** fora da tela inicial, ou com busca digitada, 60 s sem toque mostram um aviso de 10 s e depois o totem volta ao início, apagando a busca (`VITE_INATIVIDADE_SEGUNDOS`).
- **Atualização:** as telas Início e Detalhe fazem polling a cada 30 s. A previsão é marcada como desatualizada quando o backend indica isso ou quando passam 5 minutos sem atualização.

## 5. Backend

```
backend/app/
  main.py         criação do app, lifespan (banco, GTFS, cliente, serviço, totem), handlers de erro, StaticFiles
  __main__.py     CLI: python -m app [--dev] [--host] [--porta]
  config.py       Settings (variáveis de ambiente / .env)
  excecoes.py     ErroSPTrans > ErroAutenticacaoSPTrans, SPTransIndisponivel
  api/            rotas.py (/api), rotas_dev.py (/api/dev), schemas.py (respostas), dependencias.py
  servicos/       servico_consulta.py, cliente_sptrans.py, fuso_horario.py
  dominio/        dataclasses do domínio
  persistencia/   banco.py (schema), repositorio_paradas.py (GTFS), repositorio_logs.py
```

- **Camadas:** `api` → `servicos` → `dominio`. A `persistencia` é usada pela `api` e pelo `servicos`. O domínio não depende de nada externo.
- **Estado em memória:** o `ServicoConsulta` é criado uma vez no `lifespan` e guarda os caches, com um `asyncio.Lock` por tipo para que consultas simultâneas façam uma única chamada à SPTrans ([ADR-003](decisoes/ADR-003-cache-com-fallback.md)).
- **Logs de uso:** cada `/api/previsoes` grava totem, parada, linha, estado, latência e erro (sem o token) depois de responder, via `BackgroundTasks`. Uma falha no banco nunca derruba a resposta.
- **Segurança do token:** o token fica só no `.env`, é mascarado nos logs por um filtro de logging e é removido do texto antes de gravar no banco.

As classes e suas relações estão no [diagrama de classes](diagrama-de-classes.md).

## 6. Decisões e contrato

- [Índice de decisões (ADRs)](decisoes/README.md)
- [Contrato da API REST](api.md)
- [Catálogo de mensagens de erro](catalogo-erros.md)
- [Definição de tecnologias](tecnologias.md)
- [Plano de manutenção e evolução](manutencao-e-evolucao.md)

## 7. Como rodar e onde mexer

### Rodar

| Objetivo | Como |
| :--- | :--- |
| Desenvolvimento | `cd backend && python -m app --dev` + `cd frontend && npm run dev` → http://localhost:5173 ([backend/README](../../backend/README.md)) |
| Só o frontend, sem backend | `VITE_USAR_MOCKS=true npm run dev` |
| Produção / totem | `infra/totem/iniciar.sh --quiosque` ou `infra/totem/instalar.sh` ([instalação](instalacao.md)) |
| Testes | `cd backend && pytest` · `cd frontend && npm test` ([plano de testes](../qualidade/plano-de-testes.md)) |

### Onde mexer

| Quero… | Arquivo(s) |
| :--- | :--- |
| Mudar uma rota ou o formato de resposta | `backend/app/api/rotas.py`, `schemas.py` e **atualizar** `docs/produto/api.md` |
| Mudar uma regra de negócio, o cache ou a ordenação | `backend/app/servicos/servico_consulta.py` |
| Tratar um novo formato da Olho Vivo | `backend/app/servicos/cliente_sptrans.py` + uma fixture nova em `backend/tests/fixtures/` |
| Mudar TTLs, parada, timeout ou caminhos | `backend/.env` (ver `backend/app/config.py`) |
| Mudar uma mensagem de erro para o passageiro | `frontend/src/servicos/erro.js` + `docs/produto/catalogo-erros.md` |
| Mudar uma tela | `frontend/src/telas/` (e o teste correspondente em `frontend/tests/`) |
| Mudar cores, fontes ou tamanhos | `frontend/src/tokens/tokens.css` |
| Mudar o tempo de inatividade ou o timeout | `frontend/.env` (`VITE_INATIVIDADE_SEGUNDOS`, `VITE_API_TIMEOUT_MS`) e gerar um build novo |
| Mudar a inicialização do totem | `infra/totem/` + `docs/produto/instalacao.md` |

### Rastreabilidade US → código → teste

| US | Frontend | Backend | Testes principais |
| :--- | :--- | :--- | :--- |
| US01 Linhas do ponto e sentidos | `TelaInicio`, `ItemLinha` | `GET /api/linhas`, `ServicoConsulta.buscar_linhas`, `RepositorioParadas.buscar_linhas_da_parada`, `ClienteSPTrans.buscar_linhas_com_previsao` | `TelaInicio.test.jsx`, `componentes.test.jsx`, `test_servico_consulta.py`, `test_integracao_rotas.py` |
| US02 Busca por toque e teclado | `TelaInicio`, `TecladoVirtual`, `useDebounce` | filtro `termo` em `buscar_linhas` | `TelaInicio.test.jsx`, `TecladoVirtual.test.jsx`, `useDebounce.test.js`, `test_servico_consulta.py` |
| US03 Itinerário simplificado | `TelaDetalheLinha` | `GET /api/linhas/{c}/paradas`, `RepositorioParadas.buscar_itinerario_linha`, `ServicoConsulta.consultar_paradas` | `TelaDetalheLinha.test.jsx`, `test_repositorio_paradas.py`, `test_api.py`, `test_integracao_rotas.py` |
| US04 Retorno por inatividade | `App`, `useInatividade`, `AvisoInatividade` | — | `useInatividade.test.js`, `inatividade.test.jsx`, `AvisoInatividade.test.jsx` |
| US05 Mapa do ponto | `TelaMapa`, `MapaDoPonto` | `GET /api/totem`, GTFS | `TelaMapa.test.jsx`, `MapaDoPonto.test.jsx`, `test_api.py` |
| US06 Previsão de chegada | `TelaDetalheLinha`, `TelaInicio` | `GET /api/previsoes`, `ServicoConsulta.consultar_previsoes`, `ClienteSPTrans.obter_previsoes`, `PrevisaoChegada` | `TelaDetalheLinha.test.jsx`, `test_cliente_sptrans.py`, `test_dominio.py`, `test_integracao_rotas.py` |
| US07 Horário da atualização | `TelaDetalheLinha`, `TelaInicio`, `RodapeTotem` | `horario_referencia`, `desatualizado`, `X-Dados-Desatualizados` | `TelaDetalheLinha.test.jsx`, `api.test.js`, `test_api.py`, `test_servico_consulta.py` |
| US08 Falhas e nova tentativa | `AvisoErro`, `erro.js`, `api.js` | handlers em `main.py`, `excecoes.py`, fallback do cache | `api.test.js`, `AvisoErro.test.jsx`, `test_cliente_sptrans.py`, `test_integracao_rotas.py` |

A matriz completa por critério de aceitação está no [plano de testes](../qualidade/plano-de-testes.md#8-matriz-de-rastreabilidade-us--critério--teste).

## 8. Histórico: arquitetura inicial

A arquitetura da Entrega 2 previa um **módulo opcional de IA no backend**: Whisper para transcrever áudio e uma LLM para extrair o destino. Ela previa também um banco "local ou em nuvem". O que mudou na implementação:

- **Voz:** em vez de enviar áudio ao backend, a busca por voz usa o reconhecimento de fala do próprio navegador, quando disponível, e só preenche o campo de busca. As US11 e US12 (áudio e comandos de voz) ficaram fora do MVP.
- **Banco:** só SQLite local, sem nuvem.
- **Linhas do ponto:** a estratégia passou por três versões até chegar à abordagem híbrida GTFS + tempo real ([ADR-001](decisoes/ADR-001-linhas-do-ponto.md)).
- **Frontend e backend** rodam na mesma máquina e na mesma origem ([ADR-005](decisoes/ADR-005-mesma-origem-e-quiosque.md)).
