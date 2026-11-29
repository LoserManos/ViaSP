# ADR-003: Cache em memória com fallback para o último dado desatualizado

**Data:** 08/11/2026 (PR #101; registrado como ADR em 29/11/2026) · **Status:** Aceito · **Relacionado:** ISS-11 (#67), US07, US08

## Contexto
- Várias pessoas tocam no totem em sequência, e as telas fazem polling a cada 30 s. Sem proteção, cada toque viraria uma chamada à SPTrans, com risco de lentidão e de bloqueio.
- A Olho Vivo fica instável às vezes (timeouts e 5xx). Para o passageiro, um horário de alguns minutos atrás, **marcado como antigo**, é melhor que uma tela de erro.

## Decisão
O `ServicoConsulta` mantém um cache em memória por tipo de consulta, com TTL configurável por variável de ambiente:

| Consulta | TTL padrão | Variável |
| :--- | :--- | :--- |
| Linhas do ponto | 60 s | `CACHE_TTL_LINHAS_SEGUNDOS` |
| Paradas da linha | 1 h | `CACHE_TTL_PARADAS_SEGUNDOS` |
| Previsões | 15 s | `CACHE_TTL_PREVISOES_SEGUNDOS` |

- Um `asyncio.Lock` por cache faz com que consultas simultâneas resultem em **uma** chamada à SPTrans.
- Se a SPTrans falhar depois do TTL e houver resultado anterior, ele é devolvido com `desatualizado = true` (no corpo da previsão e no cabeçalho `X-Dados-Desatualizados`) e com a mensagem de erro. Falhas nunca entram no cache.
- Sem resultado anterior, as previsões voltam como `estado: falha` (HTTP 200), e as demais rotas devolvem o erro padronizado (ADR-004).

## Consequências
- Toques e polling não multiplicam as chamadas externas, e a latência percebida cai.
- O cache se perde quando o backend reinicia. Isso é aceitável: o próximo acesso repopula o cache em segundos.
- O frontend precisa exibir a marca de desatualizado e manter o último dado visível. Isso foi implementado na ISS-20.
- A previsão pode ficar até 15 s defasada mesmo com a SPTrans no ar. O horário de referência exibido (US07) deixa isso claro.
