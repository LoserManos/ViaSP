# ADR-004: Erros padronizados no backend e catálogo de mensagens no frontend

**Data:** 31/10/2026 (backend, ISS-13.2) e 28/11/2026 (catálogo, ISS-20, PR #106); registrado como ADR em 29/11/2026 · **Status:** Aceito · **Relacionado:** US08

## Contexto
A US08 exige cobrir as falhas de comunicação com mensagens claras, sem termos técnicos, e com a opção de tentar de novo. O backend conhece a causa técnica (timeout, token, resposta inválida), e o passageiro precisa de uma frase simples.

## Decisão
- **Backend:** as falhas da SPTrans viram exceções de uma hierarquia (`ErroSPTrans` > `ErroAutenticacaoSPTrans`, `SPTransIndisponivel`). Handlers em `app/main.py` respondem sempre no formato `{codigo, mensagem, tentar_novamente}` (503 `sptrans_indisponivel`, 502 `erro_autenticacao` / `erro_sptrans`, 422 `requisicao_invalida`, 501 `nao_implementado`), sem expor o detalhe técnico.
- **Previsões:** como são a informação principal, a falha vem no corpo com HTTP 200 (`estado: falha` e `mensagem_erro`), para o frontend tratar sem exceção.
- **Frontend:** `servicos/erro.js` normaliza qualquer falha (rede, timeout do `AbortController`, HTTP, payload) em um código do [catálogo](../catalogo-erros.md), com título, mensagem e indicação de nova tentativa. O componente `AvisoErro` exibe o resultado. Um teste automático garante que nenhuma mensagem contenha termos técnicos.

## Consequências
- Um único lugar para mudar cada texto exibido ao passageiro.
- Os códigos do backend fazem parte do contrato (`docs/produto/api.md`). Um código novo exige atualizar o catálogo.
- Erros fora do catálogo (por exemplo, das rotas de dev) preservam a mensagem original.
