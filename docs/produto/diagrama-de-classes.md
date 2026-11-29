# Diagrama de classes

> **Issue:** ISS-34.2 (#81). Reflete as classes **implementadas** em `backend/app`, com os nomes iguais aos do código. O modelo da Entrega 2 (indicativo) está registrado no fim deste documento.

## 1. Domínio, serviços e persistência

```mermaid
classDiagram
    direction LR

    class Totem {
        +str identificador
        +Parada parada
    }
    class Parada {
        +int codigo
        +str nome
        +str endereco
        +float latitude
        +float longitude
    }
    class Linha {
        +int codigo
        +str numero
        +int sentido
        +str origem
        +str destino
    }
    class Veiculo {
        +str prefixo
    }
    class PrevisaoChegada {
        +str horario_previsto
        +Veiculo veiculo
        +calcular_tempo_de_espera(referencia) int
    }
    class EstadoConsulta {
        <<enumeration>>
        SUCESSO
        SEM_PREVISAO
        FALHA
    }
    class ConsultaPrevisao {
        +Parada parada
        +Linha linha
        +datetime horario_consulta
        +str horario_referencia
        +EstadoConsulta estado
        +list~PrevisaoChegada~ previsoes
        +str mensagem_erro
        +bool desatualizado
        +int latencia_ms
        +foi_bem_sucedida() bool
        +possui_previsoes() bool
    }

    class ServicoConsulta {
        -dict _cache_linhas
        -dict _cache_paradas
        -dict _cache_previsoes
        -float _ttl_linhas_segundos
        -float _ttl_paradas_segundos
        -float _ttl_previsoes_segundos
        +buscar_linhas(parada, termo) ListaCacheada~Linha~
        +consultar_paradas(linha, limite_numero_paradas) ListaCacheada~Parada~
        +consultar_previsoes(parada, linha) ConsultaPrevisao
    }
    class ListaCacheada~T~ {
        +bool desatualizado
    }
    class ClienteSPTrans {
        -str _token
        -AsyncClient _http
        -bool _autenticado
        +autenticar()
        +buscar_linhas(termo) list~Linha~
        +buscar_paradas(codigo_linha) list~Parada~
        +buscar_linhas_com_previsao(codigo_parada) list~Linha~
        +buscar_linhas_da_parada(codigo_parada) list~Linha~
        +buscar_parada(codigo, termo) Parada
        +obter_previsoes(codigo_parada, codigo_linha) ConsultaPrevisao
        +fechar()
    }
    class RepositorioParadas {
        +importar_gtfs(caminho) int
        +buscar(codigo) Parada
        +buscar_itinerario_linha(numero_linha, destino, sentido) list~Parada~
        +buscar_linhas_da_parada(codigo_parada) list~dict~
        +buscar_na_area(lat_min, lat_max, lon_min, lon_max, limite) list~Parada~
        +contar() int
        +contar_viagens() int
    }
    class RepositorioLogs {
        +registrar_consulta(totem_id, consulta, latencia_ms, erro)
    }

    class ErroSPTrans {
        <<exception>>
    }
    class ErroAutenticacaoSPTrans {
        <<exception>>
    }
    class SPTransIndisponivel {
        <<exception>>
    }

    Totem "0..*" --> "1" Parada : instalado em
    ConsultaPrevisao "0..*" --> "1" Parada : consulta
    ConsultaPrevisao "0..*" --> "1" Linha : consulta
    ConsultaPrevisao "1" *-- "0..*" PrevisaoChegada : contém
    ConsultaPrevisao --> EstadoConsulta
    PrevisaoChegada "0..*" --> "1" Veiculo : refere-se a

    ServicoConsulta --> ClienteSPTrans : usa
    ServicoConsulta --> RepositorioParadas : usa (malha GTFS)
    ServicoConsulta ..> ConsultaPrevisao : produz e guarda em cache
    ServicoConsulta ..> ListaCacheada : produz
    ClienteSPTrans ..> ConsultaPrevisao : cria
    ClienteSPTrans ..> ErroSPTrans : lança
    RepositorioLogs ..> ConsultaPrevisao : registra
    ErroSPTrans <|-- ErroAutenticacaoSPTrans
    ErroSPTrans <|-- SPTransIndisponivel
```

## 2. Como as peças se ligam na aplicação

```mermaid
classDiagram
    direction TB
    class FastAPI_app {
        <<app.main.criar_app>>
        state.servico_consulta
        state.repositorio_paradas
        state.repositorio_logs
        state.totem
    }
    class router {
        <<app.api.rotas>>
        GET /api/saude
        GET /api/totem
        GET /api/linhas
        GET /api/linhas/codigo/paradas
        GET /api/previsoes
    }
    class router_dev {
        <<app.api.rotas_dev>>
        GET /api/dev/paradas
        PUT /api/dev/parada
    }
    class Settings {
        <<app.config>>
        sptrans_token
        parada_codigo
        cache_ttl_*_segundos
        gtfs_caminho
        banco_caminho
        frontend_dist_caminho
    }
    FastAPI_app --> router
    FastAPI_app --> router_dev : só com --dev
    FastAPI_app ..> Settings : lê no lifespan
    router ..> ServicoConsulta : Depends(get_servico_consulta)
    router ..> RepositorioParadas : Depends(get_repositorio_paradas)
    router ..> RepositorioLogs : BackgroundTasks
    router_dev ..> RepositorioParadas
```

## 3. Leitura do modelo

- **Domínio** (`app/dominio`): dataclasses sem dependência externa.
  - **Totem** guarda a configuração do equipamento: o identificador e a **Parada** onde está instalado.
  - **Linha** representa um sentido de operação (`sentido` 1 ou 2), identificado pelo `codigo` da Olho Vivo.
  - **ConsultaPrevisao** é o resultado de uma consulta de previsão. O `estado` distingue sucesso, ausência de previsão e falha (US07 e US08). `desatualizado` indica que o dado veio do cache depois de uma falha, e `latencia_ms` alimenta os logs.
  - **PrevisaoChegada** calcula o tempo de espera em minutos, considerando a virada da meia-noite e sem nunca devolver valor negativo.
- **ServicoConsulta** (`app/servicos/servico_consulta.py`) concentra as regras de negócio. Mantém três caches em memória (linhas 60 s, paradas 1 h, previsões 15 s, configuráveis), com um `asyncio.Lock` por cache. Em caso de falha, serve o último resultado marcado como desatualizado. **ListaCacheada** é uma `list` com o atributo `desatualizado`, que a rota transforma no cabeçalho `X-Dados-Desatualizados`.
- **ClienteSPTrans** (`app/servicos/cliente_sptrans.py`) é o único ponto que conversa com a Olho Vivo:
  - autentica na primeira chamada e reautentica uma vez se a sessão expirar;
  - converte o JSON em objetos de domínio, tolerando campos ausentes;
  - traduz as falhas na hierarquia de **ErroSPTrans**: `SPTransIndisponivel` para timeout, rede e 5xx; `ErroAutenticacaoSPTrans` para token recusado; `ErroSPTrans` para 4xx e JSON inválido. Os handlers em `app/main.py` convertem essas exceções no [formato padrão de erro](api.md).
- **RepositorioParadas** e **RepositorioLogs** (`app/persistencia`) usam o SQLite.
  - O primeiro importa o GTFS (paradas, viagens e itinerários) e responde às consultas de parada, itinerário, linhas da parada e área do mapa.
  - O segundo grava os logs de uso sem o token e sem propagar falhas do banco.

As multiplicidades indicam quantos objetos participam de cada relação (`1` é exatamente um, `0..*` é zero ou mais). O losango preenchido indica composição. As setas tracejadas indicam dependência de uso, e a seta com triângulo indica herança.

## 4. Histórico: modelo da Entrega 2

O modelo inicial (indicativo) já tinha as classes de domínio e a divisão entre `ServicoConsulta` e `ClienteSPTrans`, e os nomes foram mantidos. Durante a implementação entraram:

- os atributos `mensagem_erro`, `desatualizado` e `latencia_ms` em `ConsultaPrevisao` (US08 e logs);
- o enum `EstadoConsulta`;
- `ListaCacheada` e os caches do `ServicoConsulta` (ISS-11);
- `buscar_linhas_com_previsao` no cliente ([ADR-001](decisoes/ADR-001-linhas-do-ponto.md));
- a hierarquia de exceções (ISS-05);
- os repositórios de persistência: `RepositorioParadas` para o GTFS ([ADR-002](decisoes/ADR-002-gtfs-local.md)) e `RepositorioLogs` (ISS-12).
