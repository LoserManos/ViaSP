# Entrega 5 — Apresentação final e relatório final

**Projeto:** ViaSP — Ponto de Ônibus Inteligente.

**Prazo:** 01/12/2026 (apresentação com demonstração ao vivo em 03/12/2026).

**Versão apresentada:** tag `v0.3.0` na `main`, com a validação na API real registrada depois da tag.

Este documento reúne a [apresentação final](#apresentação-final) e o [relatório final](#relatório-final) pedidos no [enunciado do trabalho](../enunciado/enunciado-trabalho.md#entrega-5--apresentação-final). Ele analisa os resultados, registra os desafios superados e lista as melhorias futuras. O detalhe técnico está nos documentos da [Entrega 3](entrega-3.md), que este relatório não repete.

## Materiais da entrega

| Requisito do enunciado | Onde está |
| --- | --- |
| Apresentação final com demonstração ao vivo da solução | Seção [Apresentação final](#apresentação-final) deste documento: [Slides "ViaSP — Apresentação final"](https://docs.google.com/presentation/d/10m4iWcxbrgJzyGXxhBjATrsLsKbKP1hubg9Zw2f_IPQ/edit?usp=sharing) no Google Slides e [roteiro da demonstração](#roteiro-da-demonstração) |
| Evidência da integração com a API de dados abertos | [Seção 2 do relatório final](#2-evidência-da-integração-com-a-api-olho-vivo) e a coluna B do [roteiro de validação](../qualidade/roteiro-validacao-mvp.md) |
| Relatório final com análise dos resultados, desafios superados e melhorias futuras | Seção [Relatório final](#relatório-final) deste documento: [1](#1-o-que-foi-entregue), [2](#2-evidência-da-integração-com-a-api-olho-vivo), [3](#3-análise-dos-resultados), [4](#4-desafios-superados), [5](#5-melhorias-futuras) e [6](#6-lições-aprendidas) |

## Apresentação final

Os slides estão disponíveis em [Slides "ViaSP — Apresentação final"](https://docs.google.com/presentation/d/10m4iWcxbrgJzyGXxhBjATrsLsKbKP1hubg9Zw2f_IPQ/edit?usp=sharing) (Google Slides): 15 slides em cinco partes (processo, requisitos, arquitetura e decisões, padrões com a demonstração, verificação), com cerca de 15 minutos. O texto de cada fala está nas notas dos slides.

### Roteiro da demonstração

1. Abrir o totem com a API real: `infra/totem/iniciar.sh --quiosque`.
2. Mostrar a tela inicial com as linhas do ponto, buscar uma linha pelo teclado virtual e abrir o detalhe.
3. Apontar o "Você está aqui", as previsões e o horário da última atualização.
4. Mostrar uma falha. Há duas opções:
   - **Com a API real:** desligar o backend. A tela mantém o último dado como "Desatualizado" e mostra "Sem conexão no momento". Ao religar, o aviso some sozinho.
   - **Com a SPTrans simulada:** chamar `PUT /controle/modo/indisponivel`. Aparece o caminho completo da falha da SPTrans, com o último dado do cache e "Tentar novamente".
5. Deixar o totem parado para mostrar o aviso de inatividade e a volta à tela inicial.

**Plano B:** se a API real não responder na rede da sala, por exemplo com o bloqueio 403, fazer toda a demonstração com a SPTrans simulada. Ela usa respostas reais gravadas. A evidência da integração real continua na [seção 2 do relatório final](#2-evidência-da-integração-com-a-api-olho-vivo).

## Relatório final

### 1. O que foi entregue

O problema definido na [Entrega 1](entrega-1.md) era oferecer, no próprio ponto de ônibus, informação atualizada sobre as linhas e a previsão de chegada, sem exigir que o passageiro tenha um celular. O ViaSP resolve esse problema com um totem que:

- mostra as linhas que passam no ponto e o sentido de cada uma (US01);
- busca uma linha pelo teclado virtual na tela (US02);
- mostra o itinerário da linha com o "Você está aqui" (US03);
- volta sozinho à tela inicial depois de um tempo sem uso, com aviso (US04);
- mostra o ponto no mapa (US05);
- mostra a previsão dos próximos ônibus, atualizada a cada 30 s (US06);
- informa o horário da última atualização e avisa quando o dado está desatualizado (US07);
- explica cada falha em linguagem simples e oferece "Tentar novamente", sem apagar o último dado (US08).

As oito histórias do MVP estão implementadas e testadas. O totem roda o build de produção servido pelo backend, no Chromium em modo quiosque, e volta sozinho depois de um reinício ([instalação](../produto/instalacao.md)).

#### Números do projeto

| Indicador | Valor |
| --- | --- |
| Sprints com milestone e review no GitHub | 7 |
| Issues fechadas | 66 |
| Pull requests integrados | 44 |
| Decisões de arquitetura registradas | 6 ADRs ([índice](../produto/decisoes/README.md)) |
| Testes automatizados aprovados no CI | 396 de 396: 178 no backend, 190 no frontend e 28 cenários de aceitação |
| Cobertura de linhas | 97% no backend e 94,7% no frontend (mínimo do CI: 80%) |
| Defeitos encontrados antes da entrega | 9, todos corrigidos com teste de regressão |

Fontes: GitHub em 30/11/2026, [relatório de testes](../qualidade/relatorio-de-testes.md).

### 2. Evidência da integração com a API Olho Vivo

A integração usa duas fontes de dados abertos da SPTrans:

- **API Olho Vivo**, para autenticação e previsão de chegada em tempo real. Só o `ClienteSPTrans` conhece o formato dela.
- **GTFS da SPTrans**, importado no SQLite, para as linhas do ponto, as paradas e os itinerários ([ADR-001](../produto/decisoes/ADR-001-linhas-do-ponto.md), [ADR-002](../produto/decisoes/ADR-002-gtfs-local.md)).

A integração foi verificada de três formas:

1. **Teste de contrato com a API real.** `pytest -m integration` autentica na Olho Vivo e confere o formato das respostas usadas pelo totem. Resultado em 29/11/2026: **4 de 4 aprovados**.
2. **Passagem manual com a API real.** Em 29/11/2026, das 16:38 às 16:43, foi percorrida a coluna B do [roteiro de validação](../qualidade/roteiro-validacao-mvp.md) no build de produção. Configuração: parada do totem 440016921 (Av. Paulista, 2027) e tela de 1080×1920. Resultado: **23 critérios aprovados e nenhum reprovado** (além das verificações de ausência do token e gravação de logs). Os outros quatro critérios das US01–US08 ficaram com a cobertura dos testes automatizados:
   - o `03.4` e o `05.2` exigem a SPTrans ou a rede fora do ar com o backend ligado, o que não dá para provocar com a API real (cobertos na coluna A e nos testes automatizados);
   - o `04.3` e o `08.5` já são cobertos pelos testes de integração e ponta a ponta.
3. **Logs de uso.** A tabela `log_consulta` gravou 194 consultas reais durante a passagem:
   - 92 com previsão e 102 sem ônibus a caminho;
   - todas com a parada do totem;
   - latência média entre 36 e 59 ms e máxima de 316 ms.

   O token não aparece nas respostas da API, no log do servidor nem no banco.

Para reproduzir a evidência dos logs:

```bash
sqlite3 backend/data/totem.db \
  "SELECT estado, COUNT(*), ROUND(AVG(latencia_ms)), MAX(latencia_ms) FROM log_consulta GROUP BY estado;"
```

Durante o desenvolvimento, os testes usaram uma **SPTrans simulada** com respostas reais gravadas no spike da Sprint 4 (#54). O simulador permite provocar indisponibilidade, lentidão e falha de autenticação sem depender da rede.

### 3. Análise dos resultados

**O MVP cumpre o objetivo da Entrega 1.** Com a API real, a tela inicial listou as 20 linhas do ponto. O detalhe da `175P-10` mostrou as 60 paradas, o "Você está aqui" na parada certa e as previsões de 2 e 17 minutos, em ordem. As previsões se atualizaram sozinhas.

**O totem continua útil quando algo falha.** Esse era o principal risco técnico, porque o totem depende de uma API externa e de rede. Com o backend desligado, a tela manteve as últimas previsões marcadas como "Desatualizado" e mostrou "Sem conexão no momento". Quando o backend voltou, a atualização automática refez a consulta e o aviso sumiu em menos de 30 s, sem ninguém tocar na tela. Os testes com a SPTrans simulada cobrem os outros casos: indisponibilidade, lentidão e falha de autenticação.

**Os requisitos guiaram o código e os testes.** Cada critério de aceitação das US01 a US08 tem pelo menos um teste automatizado com o ID do critério no nome ([matriz de rastreabilidade](../qualidade/plano-de-testes.md)). Isso permitiu saber, a qualquer momento, o que estava pronto. Também permitiu achar defeitos que a inspeção manual não pegaria:
- o D7: dois testes que nunca rodavam;
- o D8: uma linha trocada por outra parecida.

**Limitações.**
- A passagem manual com a API real foi curta, de 5 minutos em uma tarde, e em um único ponto de ônibus. Não mede o comportamento ao longo de um dia inteiro nem em horário de pico.
- A clareza das mensagens de erro foi lida só pelo grupo. A leitura por alguém de fora (ISS-20.1) continua pendente.
- O totem não foi testado com o público-alvo (pessoas idosas e com deficiência visual). O fluxo foi validado no protótipo do Figma, mas o produto final, não.
- As funcionalidades de acessibilidade avançada (US09 a US11) ficaram fora do MVP. É nelas que as personas Kleber e Fátima mais se beneficiariam.

### 4. Desafios superados

| Desafio | Efeito | Como resolvemos | Onde está |
| --- | --- | --- | --- |
| A Olho Vivo só lista as linhas que têm ônibus a caminho | De madrugada, ou em linhas com pouca frequência, o ponto pareceria vazio | Combinar a malha do GTFS (todas as linhas do ponto) com a previsão em tempo real | [ADR-001](../produto/decisoes/ADR-001-linhas-do-ponto.md), [ADR-002](../produto/decisoes/ADR-002-gtfs-local.md) |
| A SPTrans pode cair ou ficar lenta | O totem ficaria sem informação ou travado | Cache em memória com reserva do último dado, marcado como desatualizado, e mensagens simples por tipo de falha | [ADR-003](../produto/decisoes/ADR-003-cache-com-fallback.md), [ADR-004](../produto/decisoes/ADR-004-erros-padronizados.md) |
| Testar falhas da API sem depender da rede | Os testes ficariam instáveis e lentos | Injeção de dependência no FastAPI e uma SPTrans simulada com respostas reais gravadas | [Plano de testes](../qualidade/plano-de-testes.md) |
| Bloqueio 403 da Cloudflare em 29/11, a partir de uma das máquinas | Ameaçou a validação com a API real perto do prazo | Os testes continuaram na SPTrans simulada. De outra rede a API respondeu normalmente, e a coluna B foi feita no mesmo dia | [Roteiro de validação](../qualidade/roteiro-validacao-mvp.md) |
| A busca de linhas da SPTrans é aproximada | Uma linha sem previsão era trocada por outra parecida (8000-10 virava 8000-1). Só o teste ponta a ponta achou (D8) | Conferir o código exato da linha antes de usar a resposta | PR #121 |
| O timeout do frontend (10 s) era menor que o pior caso do backend | O dado desatualizado do cache nunca chegava à tela (D9) | Aumentar o timeout do frontend para 30 s | Commit `5fd1b84` |
| Dados inventados do protótipo continuaram na tela | O passageiro veria um endereço e uma tarifa que nenhuma fonte fornece (D1, D2, D6) | Remover os dados fixos e mostrar só o que vem da API ou do GTFS | PRs #114 e #119 |
| Testes que nunca rodavam por causa do nome do arquivo | Falsa sensação de cobertura (D7) | Renomear para o padrão do pytest na varredura de refatoração | PR #119 |
| Rodar como quiosque sem servidor separado para o frontend | Mais uma peça para cair no totem | O próprio FastAPI serve o build, na mesma origem da API, e o Chromium abre em modo quiosque | [ADR-005](../produto/decisoes/ADR-005-mesma-origem-e-quiosque.md) |
| Manter o token da SPTrans em segredo num repositório público | Um vazamento exigiria trocar o token | Token só no `.env`, fora do git, e mascarado nos logs e no banco | [Manutenção, seção 2.2](../produto/manutencao-e-evolucao.md#22-trocar-o-token-da-sptrans) |

### 5. Melhorias futuras

A ordem segue o [roteiro de evolução](../produto/manutencao-e-evolucao.md#4-roteiro-de-evolução-iss-352), que prioriza o impacto nas personas e o esforço sobre a arquitetura atual.

**Próxima versão (esforço baixo ou médio):**

1. **Alto contraste e tipografia ampliada** (US09): um segundo conjunto de design tokens, alternado por um botão sempre visível.
2. **Navegação não dependente de cores** (US10): todo estado com ícone e texto.
3. **Leitura em áudio** (US11): síntese de voz do navegador, sem backend novo.
4. **Defeitos da validação com a API real:**
   - D10: abrir o detalhe da linha já rolado até o "Você está aqui";
   - D11: corrigir o espaço em "Atualizado em : 16:38".
5. **Dívida técnica** ([relatório de refatorações, seção 4](../qualidade/relatorio-de-refatoracoes.md#4-dívida-técnica-restante-para-as-próximas-iterações)):
   - dividir a `TelaDetalheLinha` (cerca de 640 linhas);
   - tirar as cores de linha fixas no código;
   - extrair o padrão de cache repetido no `ServicoConsulta`.

**Versões seguintes (esforço alto):**

6. **Vários pontos de ônibus**: instalação padronizada, logs centralizados e um painel de saúde dos totens. Cada totem já é configurado por `PARADA_CODIGO`.
7. **Comandos de voz** (US12): hoje o navegador só transcreve a busca. Entender perguntas como "quando passa o 8000?" exigiria reconhecimento de fala e um modelo de linguagem no backend, com custo e privacidade a avaliar.
8. **Pontos de referência, sugestão de linhas por destino e rotas multimodais** (US13 a US15): exigem cruzar o GTFS com outras fontes, como o metrô, o trem e o OpenStreetMap.

**Avaliação com usuários.** Antes de evoluir as funcionalidades, vale testar o totem com pessoas do público-alvo, num ponto de ônibus real. Também vale acompanhar os logs de uso por algumas semanas, com as consultas da [seção 2.4 do plano de manutenção](../produto/manutencao-e-evolucao.md#24-monitorar-falhas-pelos-logs-de-uso).

### 6. Lições aprendidas

- **Critérios verificáveis desde a fase de requisitos pagaram o esforço.** Requisitos, código e testes apontaram para a mesma coisa, e a matriz de rastreabilidade virou o checklist de "pronto".
- **O teste ponta a ponta achou o defeito mais sutil (D8).** Os testes unitários passavam porque cada parte funcionava isolada.
- **Dependências externas precisam de um plano B desde o início.** A SPTrans simulada, criada para testar falhas, também salvou a validação quando apareceu o bloqueio 403.
- **Dados de protótipo vazam para o produto.** Três dos nove defeitos (D1, D2 e D6) vieram de textos e valores do protótipo que ficaram no código.
