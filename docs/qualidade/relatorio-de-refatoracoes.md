# Relatório de Refatorações — ViaSP

> **Issue:** ISS-33 (#80) · **Épico:** #51 · **Regra:** refatorar só com os testes verdes antes e depois, sem mudar o comportamento. Correções de comportamento encontradas durante a varredura ficam em commits `fix` separados e aparecem na seção 3.

Cada refatoração registra o **motivo** (o *code smell*), o **antes**, o **depois**, o **PR** e o estado dos testes.

## 1. Registro contínuo (durante o desenvolvimento, ISS-33.1)

| # | Data | Motivo | Antes | Depois | PR | Testes |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| H1 | 31/10/2026 | Código morto nos testes | `test_servico_consulta.py` com trechos de teste sem uso | Trechos removidos (commit `3d735f4`) | #91 | ✅ verdes |
| H2 | 31/10/2026 | Imports sem uso | `servico_consulta.py` importava módulos não usados | Imports removidos (commit `92e3a63`) | #92 | ✅ |
| H3 | 03/11/2026 | Elementos fora do escopo do MVP (alinhamento ao protótipo) | Cabeçalho com botão de alto contraste e selo "PT-BR" | Removidos do `CabecalhoTotem` (commit `7c067f9`). O alto contraste fica para a US09 | #100 | ✅ |
| H4 | 03/11/2026 | Simplificação da tela (alinhamento ao protótipo) | Detalhe da linha com uma seção "principais paradas da rota" separada | Seção removida (commit `d7d6a62`) | #100 | ✅ |
| H5 | 08/11/2026 | Responsabilidade fora do lugar | Botão "escolher parada" (ferramenta de dev) no cabeçalho público | Removido do cabeçalho. O seletor fica no mapa, só no modo dev (commit `f732e6b`) | #103 | ✅ |
| H6 | 28/11/2026 | Duplicação de componentes de erro | `MensagemErro` e `AvisoErro` com a mesma função, e `MensagemErro.css` órfão | Só o `AvisoErro`. `MensagemErro.jsx/.css` removidos (commit `5fd1b84`) | #106 | ✅ 119 testes |
| H7 | 28/11/2026 | Lógica condicional espalhada | Mapeamento de erro em `if`s encadeados em `normalizarErro`, com códigos em maiúsculas misturados | Catálogo central (`CATALOGO_ERROS`) + regras de classificação ordenadas (`REGRAS_CLASSIFICACAO`) em `erro.js` | #106 | ✅ |
| H8 | 29/11/2026 | Acoplamento do código de produção aos dados de teste | `api.js` importava `dadosMock` de forma estática, e os mocks iam no bundle de produção | `import()` sob demanda, só fora do build de produção (`MOCKS_PERMITIDOS`) | #114 | ✅ 156 testes |

## 2. Varredura final de *code smells* (ISS-33.2 e ISS-33.3)

Feita depois da integração do MVP (#114), no PR desta issue. Ferramentas: `ruff`, `eslint`, busca por símbolos sem referência, comparação entre rotas, ADRs e código, e a contagem de testes coletados.

| # | Motivo | Antes | Depois | Commit | Testes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| R1 | **Código morto** (funcionalidade abandonada) | `ClienteSPTrans.buscar_linhas_da_parada` (~50 linhas) com duas constantes e dois testes: era a varredura da opção (b) do ADR-001, abandonada em 02/11/2026, e ninguém a chamava | Método, constantes, imports e testes removidos. A docstring do cliente passa a listar os endpoints realmente usados | `refactor(sptrans)` | ✅ backend 171 |
| R2 | **Teste que não rodava** (nome fora do padrão) e duplicação de arquivo | `backend/tests/teste_servico_consulta.py`: o prefixo `teste_` não casa com `test_*.py`, então o pytest **nunca coletava** os testes de ordenação das previsões e de falha de comunicação | Testes movidos para `test_servico_consulta.py`, onde passam a rodar | `refactor(testes)` | ✅ backend **171 → 173** (os 2 testes "perdidos" passam) |
| R3 | **Código morto** (arquivos sem referência) | `VisualizacaoFigma.jsx/.css` e `TelaDemonstracao.jsx/.css` (~1000 linhas) sem nenhum import, e `src/assets/*` e `public/icons.svg` do template do Vite. Excluídos da cobertura só para não distorcer as métricas | Arquivos e exclusões de cobertura removidos | `refactor(frontend)` | ✅ frontend 157 |
| R4 | **Nomes duplicados e dados fictícios** (herança do protótipo) | `TelaDetalheLinha` e `TelaMapa` aceitavam dois nomes por callback (`aoVoltar`/`onBack`, `aoAbrirMapa`/`onMap`, `aoSelecionarLinha`/`onOpenLine`), além de `code`/`initialLine`, e exportavam `LineScreen`, `MapSection` e `MapaScreen`. O `App` passava os dois nomes. Sem linha, o detalhe usava uma linha fictícia (`linhasConhecidas`, e um fallback `codigo: 1001` que consultaria **uma linha real errada**) | Só as props em português. Sem linha, a tela mostra o aviso que já existia. O `App` passa `aoSelecionarLinha={irParaDetalhe}` | `refactor(telas)` | ✅ frontend 157 |

Verificações da ISS-33.3:

| Item | Resultado |
| :--- | :--- |
| `NotImplementedError` em código de negócio | Nenhum. Fica só o handler genérico de 501 em `main.py`, que faz parte do contrato de erros. O README do backend, que ainda dizia que os métodos levantavam `NotImplementedError`, foi atualizado |
| TODO, FIXME ou XXX sem issue | Nenhum em `backend/app` ou `frontend/src` |
| Dependências sem uso | Nenhuma. As 5 do backend e as 3 de runtime e 16 de desenvolvimento do frontend estão em uso |
| `ruff check` / `ruff format --check` | Sem avisos |
| `eslint` / `prettier --check` | Sem avisos |

## 3. Correções encontradas na varredura (commit `fix`, fora da regra de "sem mudar comportamento")

| # | Defeito | Correção | Commit |
| :--- | :--- | :--- | :--- |
| F1 | A tela de detalhe mostrava ao passageiro **dados que nenhuma fonte fornece**: "Tarifa R$ 5,00", "Funcionamento 4h40 – 0h30" e "Intervalo médio 12 min" (padrões do protótipo), o selo **"Parada acessível" em toda parada** sem informação e a nota "Frota com elevador e espaço para cadeira de rodas" | Tarifa e nota removidas. Funcionamento e intervalo só aparecem quando a linha traz esses dados. O selo de acessibilidade só aparece quando a parada vem com `access === true`. "Até o fim" passa a dizer que é estimativa | `fix(detalhe)` |

Os defeitos da mesma família encontrados na validação do MVP (local inventado na tela inicial e "Você está aqui" por nome fixo) foram corrigidos no #114, e o marcador fora do itinerário no #116 (#113).

## 4. Dívida técnica restante (para as próximas iterações)

| Smell | Onde | Sugestão |
| :--- | :--- | :--- |
| Componente longo (~640 linhas, cálculo do diagrama + estados de carga + renderização) | `frontend/src/telas/TelaDetalheLinha.jsx` | Extrair um hook `usePrevisoesDaLinha` (polling, contagem regressiva e desatualizado) e um componente `DiagramaItinerario` |
| Mistura de idiomas nos nomes internos (`stops`, `departures`, `firstEta`, `hereIdx`) | `TelaDetalheLinha.jsx` | Renomear para português junto com a extração acima |
| Cores de linha fixas por número (`busRoutes`) e estimativa fixa de minutos por parada (`MIN_PER_STOP`) | `TelaDetalheLinha.jsx` | Cor vinda do GTFS (`routes.txt`). Estimativa a partir do `stop_times` do GTFS |
| Padrão "cache + trava + fallback desatualizado" repetido em três métodos | `backend/app/servicos/servico_consulta.py` | Extrair um auxiliar genérico de cache, mantendo as regras específicas de cada consulta |

## 5. Resultado

- **Testes:** backend **173** passando (eram 171 coletados, porque dois testes nunca rodavam). Frontend **159** passando. Cobertura acima das metas do [plano de testes](plano-de-testes.md).
- **Código removido:** cerca de 1.200 linhas mortas ou duplicadas, sem perda de funcionalidade.
- **Lint:** `ruff` e `eslint` sem avisos.
