# Catálogo de Mensagens de Erro — ViaSP

> **Issue:** ISS-20 / ISS-20.1 (#71) · **User Story:** US08 (#30)
> **Implementação correspondente:** [`frontend/src/servicos/erro.js`](../../frontend/src/servicos/erro.js)

Este documento define todas as mensagens exibidas ao passageiro quando ocorre alguma falha de comunicação ou indisponibilidade de dados no totem ViaSP.

## Princípios de redação

O totem atende pessoas de perfis diversos no ponto de ônibus (como a Fátima e o Arthur, descritos nos mapas de empatia), em contexto de espera e possível pressa. Por isso, toda mensagem deve seguir estas regras:

1. **Linguagem simples e sem termos técnicos:** nunca exibir palavras como *backend*, *API*, *token*, *autenticação*, *timeout*, *HTTP*, *servidor*, *cache* ou códigos numéricos (`408`, `502`, `503`).
2. **Tom calmo e direto:** informar o que aconteceu em uma frase curta e dizer o próximo passo possível.
3. **Ação imediata:** oferecer o botão **"Tentar novamente"** sempre que repetir a consulta puder resolver o problema, removendo o aviso assim que a falha passar.
4. **Preservação do último dado válido:** se a tela já estava exibindo linhas ou previsões válidas antes da falha, essas informações continuam visíveis, marcadas de forma clara como **desatualizadas**.
5. **Acessibilidade:** nenhum aviso depende apenas de cor — todos combinam ícone, título, texto explicativo e papel semântico (`role="alert"` ou `role="status"`).

---

## Tabela de falhas e mensagens

### Falhas obrigatórias (US08 / ISS-20)

| Tipo de falha | Código interno | Origem técnica (contrato / rede) | Título exibido | Mensagem exibida ao passageiro | Ação na interface |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Backend fora do ar** | `backend_indisponivel` | Falha de rede no `fetch` (`TypeError`) ou resposta `500`/`502` sem payload estruturado do backend | Sem conexão no momento | Não conseguimos atualizar as informações agora. Toque em tentar novamente em instantes. | Botão **"Tentar novamente"**; mantém último dado válido marcado como desatualizado |
| **SPTrans indisponível** | `sptrans_indisponivel` | HTTP `503` com `codigo: "sptrans_indisponivel"` ou `GET /api/previsoes` com `estado: "falha"` | Previsões indisponíveis | O serviço de horários dos ônibus está fora do ar no momento. Tente novamente em instantes. | Botão **"Tentar novamente"**; mantém último dado válido marcado como desatualizado |
| **Autenticação** | `erro_autenticacao` | HTTP `502` com `codigo: "erro_autenticacao"` (token da SPTrans inválido, ausente ou recusado) ou HTTP `401`/`403` | Serviço temporariamente indisponível | Não foi possível consultar os horários agora. Tente novamente em alguns instantes. | Botão **"Tentar novamente"**; mantém último dado válido marcado como desatualizado |
| **Tempo esgotado** | `tempo_esgotado` | Timeout da requisição no frontend (`AbortController`, padrão de 30 s via `VITE_API_TIMEOUT_MS`, acima do pior caso do backend com a SPTrans lenta) ou HTTP `408`/`504` | A consulta demorou demais | Os horários demoraram para responder. Toque em tentar novamente. | Botão **"Tentar novamente"**; mantém último dado válido marcado como desatualizado |
| **Resposta sem previsão** | `sem_previsao` | HTTP `200` em `GET /api/previsoes` com `estado: "sem_previsao"` ou `previsoes: []` | Sem previsão no momento | Nenhum ônibus desta linha tem horário previsto agora. Você pode atualizar em instantes. | Aviso calmo (não é erro crítico) com opção de **"Tentar novamente"** para consultar de novo |

### Falhas complementares do contrato

| Tipo de falha | Código interno | Origem técnica | Título exibido | Mensagem exibida ao passageiro | Ação na interface |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Resposta inesperada da SPTrans** | `erro_sptrans` | HTTP `502` com `codigo: "erro_sptrans"` | Previsões indisponíveis | O serviço de horários dos ônibus está fora do ar no momento. Tente novamente em instantes. | Botão **"Tentar novamente"**; mantém último dado válido marcado como desatualizado |
| **Consulta inválida** | `requisicao_invalida` | HTTP `422` com `codigo: "requisicao_invalida"` | Não foi possível fazer a consulta | Não conseguimos consultar esta linha agora. Volte e tente selecionar novamente. | Sem botão de retry (`tentar_novamente: false`); botão de voltar permanece visível |
| **Função não disponível** | `nao_implementado` | HTTP `501` com `codigo: "nao_implementado"` | Opção indisponível | Esta função ainda não está disponível neste ponto. | Sem botão de retry (`tentar_novamente: false`) |
| **Falha inesperada (fallback)** | `erro_desconhecido` | Qualquer outro erro não mapeado | Não foi possível atualizar | Aconteceu um imprevisto ao buscar os horários. Tente novamente. | Botão **"Tentar novamente"**; mantém último dado válido marcado como desatualizado |

---

## Comportamento com dados anteriores (desatualizados)

Em todas as telas principais (**Início** e **Detalhe da Linha**):

- **Sem dado anterior (primeira carga falhou):** exibe o componente `AvisoErro` no lugar da lista/previsão com o botão **"Tentar novamente"**.
- **Com dado anterior (falha durante atualização automática ou nova tentativa, ou resposta do backend com `desatualizado: true` / cabeçalho `X-Dados-Desatualizados: true`):**
  - Os dados válidos anteriores **continuam visíveis** na tela;
  - Um indicador explícito sinaliza que os horários exibidos estão **desatualizados**;
  - O componente `AvisoErro` aparece com a mensagem da tabela acima e o botão **"Tentar novamente"**.
- **Recuperação:** assim que uma nova tentativa (manual ou automática) retorna dados válidos atualizados, o `AvisoErro` desaparece e o indicador de desatualizado é removido.

---

## Revisão de clareza (ISS-20.1)

Checklist verificado em todas as mensagens da tabela acima:

- [x] Frases curtas (máximo de duas orações por aviso) para leitura rápida a 1–2 metros do totem.
- [x] Ausência total de termos técnicos (*backend*, *API*, *token*, *autenticação*, *timeout*, *HTTP*, *servidor*).
- [x] Linguagem respeitosa, calma e orientada à ação do passageiro.
- [x] Coerência garantida por teste automatizado em `frontend/tests/api.test.js` contra termos técnicos proibidos.
