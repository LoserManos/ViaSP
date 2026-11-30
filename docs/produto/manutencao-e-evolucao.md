# Plano de Manutenção e Evolução — ViaSP

> **Issue:** ISS-35 (#82) · **Base:** [arquitetura](arquitetura.md), [instalação](instalacao.md), [plano de testes](../qualidade/plano-de-testes.md) · **User stories futuras:** US09 a US15

Este plano diz como manter o totem funcionando, como adaptá-lo quando a SPTrans mudar e em que ordem evoluir o produto depois do MVP.

## 1. Tipos de manutenção

| Tipo | Quando acontece | Como fazer no ViaSP |
| :--- | :--- | :--- |
| **Corretiva** | Um defeito foi encontrado em uso, no roteiro de validação ou nos logs | 1. Abrir uma issue com label `bug`, a US afetada e os passos para reproduzir. 2. Escrever primeiro um teste que reproduza o defeito. 3. Corrigir, com CI verde (testes, lint e metas de cobertura). 4. Registrar no PR e, se mudou comportamento, no roteiro de validação |
| **Adaptativa** | Mudou algo fora do nosso controle: formato ou regras da API Olho Vivo, GTFS novo, versão do Python, Node ou Chromium, política dos tiles do OpenStreetMap | Seção 3 (API da SPTrans) e seção 2 (rotinas de atualização). O teste de contrato `pytest -m integration` é o alarme principal |
| **Evolutiva** | Novas funcionalidades do backlog (US09 a US15) ou outros pontos de ônibus | Seção 4. Cada item vira uma issue com critérios de aceitação Dado/Quando/Então e testes desde o início |
| **Preventiva** | Dívida técnica, dependências desatualizadas, código morto | Refatoração protegida pelos testes e registrada em `docs/qualidade/relatorio-de-refatoracoes.md` (ISS-33). Revisão periódica de dependências (seção 2.3) |

## 2. Rotinas de manutenção e operação (ISS-35.1)

### 2.1 Checklist operacional

| Frequência | Tarefa | Como | OK? |
| :--- | :--- | :--- | :--- |
| Diária (automática) | Backend no ar | `systemd` com `Restart=always`. Para conferir: `systemctl --user status viasp-backend` e `curl 127.0.0.1:8000/api/saude` | ☐ |
| Semanal | Taxa de falhas e latência | Consultas da seção 2.4 no `data/totem.db` | ☐ |
| Semanal | Erros no log do serviço | `journalctl --user -u viasp-backend --since "7 days ago" -p warning` | ☐ |
| Mensal | Backup do banco | `cp backend/data/totem.db backup/totem-$(date +%F).db` (o banco tem os logs de uso) | ☐ |
| Mensal | Teste de contrato com a API real | `cd backend && pytest -m integration -v`, em horário de operação | ☐ |
| Mensal | Dependências e vulnerabilidades | Seção 2.3 | ☐ |
| Trimestral (ou quando a SPTrans publicar) | GTFS atualizado | Seção 2.5 | ☐ |
| Quando o token expirar ou vazar | Troca do token | Seção 2.2 | ☐ |
| A cada mudança no equipamento | Roteiro manual do quiosque | Seção 6 de [`instalacao.md`](instalacao.md) | ☐ |

### 2.2 Trocar o token da SPTrans

1. Gere um token novo na [área do desenvolvedor da SPTrans](https://www.sptrans.com.br/desenvolvedores/).
2. Edite `backend/.env` e troque `SPTRANS_TOKEN=`. Nunca faça commit desse arquivo, que está no `.gitignore`.
3. Reinicie o serviço com `systemctl --user restart viasp-backend`. O cliente autentica de novo na primeira consulta.
4. Confira:
   - `journalctl --user -u viasp-backend -n 50` não mostra `Erro inesperado na autenticação` nem `erro_autenticacao`;
   - uma consulta pelo totem mostra previsões;
   - opcionalmente, `pytest -m integration`.
5. Se o token antigo vazou, revogue-o na área do desenvolvedor. O token não aparece nos logs do serviço nem no banco: ele é mascarado no logging e removido antes de gravar.

### 2.3 Atualizar dependências

```bash
# Backend
cd backend && source .venv/bin/activate
pip list --outdated
pip install -U -r requirements-dev.txt     # respeitando as faixas de versão do requirements
ruff check . && pytest --cov               # cobertura mínima de 80% (fail_under)

# Frontend
cd frontend
npm outdated && npm audit
npm update                                 # dentro das faixas do package.json; versões major, uma por PR
npm run lint && npm run format:check && npm run test:cobertura && npm run build
```

- Atualize **uma dependência major por PR**, com o CI verde.
- Depois de atualizar no totem: `git pull && infra/totem/instalar.sh`, que reinstala, gera o build e reinicia o serviço.

### 2.4 Monitorar falhas pelos logs de uso

Cada consulta de previsão é gravada em `log_consulta` (totem, parada, linha, estado, latência e erro, sem o token).

```bash
sqlite3 backend/data/totem.db
```

```sql
-- Taxa de falhas por dia
SELECT date(criado_em) AS dia,
       COUNT(*) AS consultas,
       ROUND(100.0 * SUM(estado = 'falha') / COUNT(*), 1) AS pct_falha
FROM log_consulta GROUP BY dia ORDER BY dia DESC LIMIT 14;

-- Latência da SPTrans por hora do dia (picos indicam lentidão)
SELECT strftime('%H', criado_em) AS hora, ROUND(AVG(latencia_ms)) AS media_ms, MAX(latencia_ms) AS max_ms
FROM log_consulta WHERE latencia_ms IS NOT NULL GROUP BY hora ORDER BY hora;

-- Mensagens de erro mais frequentes
SELECT erro, COUNT(*) FROM log_consulta WHERE erro IS NOT NULL GROUP BY erro ORDER BY 2 DESC LIMIT 10;

-- Linhas mais consultadas (uso do totem)
SELECT codigo_linha, COUNT(*) FROM log_consulta GROUP BY codigo_linha ORDER BY 2 DESC LIMIT 10;
```

Sinais de alerta e o que fazer:

| Sinal | Provável causa | Ação |
| :--- | :--- | :--- |
| `pct_falha` acima de 20% por vários dias | SPTrans instável, rede do totem ou token | Ver as mensagens de erro mais frequentes. Se for autenticação, trocar o token (2.2). Se for indisponibilidade, testar `curl` até a API |
| Latência média perto de 10 000 ms | Timeouts da SPTrans | Conferir a rede. Avaliar `SPTRANS_TIMEOUT_SEGUNDOS` (o frontend espera até 30 s) |
| Nenhum registro novo | Ninguém usou, backend parado ou banco sem permissão de escrita | `systemctl --user status viasp-backend` e as permissões de `data/` |
| Muitas consultas "sem previsão" em horário de pico | Mudança no formato da Olho Vivo | Rodar o teste de contrato (seção 3) |

> Depois do PR #115 (#112), `log_consulta` também tem a coluna `desatualizado`: `SUM(desatualizado)` conta as vezes em que o totem mostrou o último dado em cache durante uma falha.

### 2.5 Atualizar o GTFS sem perder os logs

O GTFS é importado quando a tabela de paradas está vazia. Apagar o `totem.db` inteiro funciona, mas **apaga também os logs de uso**. Para preservar os logs:

```bash
# 1. Coloque o GTFS novo em backend/data/gtfs/ (pasta ou .zip)
# 2. Faça o backup (2.1) e limpe só as tabelas do GTFS:
sqlite3 backend/data/totem.db "DELETE FROM parada_gtfs; DELETE FROM viagem_gtfs; DELETE FROM itinerario_gtfs;"
# 3. Reinicie: o backend reimporta na subida
systemctl --user restart viasp-backend
journalctl --user -u viasp-backend -n 20 | grep "paradas importadas"
```

## 3. Manutenção adaptativa: mudanças na API da SPTrans

O `ClienteSPTrans` é o **único** ponto que conhece o formato da Olho Vivo (ver a [arquitetura](arquitetura.md#5-backend)). Quando a API mudar:

1. **Detectar.** O teste de contrato mensal (`pytest -m integration`) falha. Outros sinais são o aumento de `erro_sptrans` nos logs ou previsões vazias em horário de pico.
2. **Capturar.** Salve a resposta nova como fixture em `backend/tests/fixtures/` e escreva um teste que a use, ainda falhando.
3. **Adaptar** só os conversores do `ClienteSPTrans` (`_converter_linha`, `_converter_parada`, `_converter_previsao_chegada`, `obter_previsoes`), mantendo os objetos de domínio. Assim, o `ServicoConsulta`, as rotas e o frontend não mudam.
4. **Se a mudança afetar o contrato `/api`** (por exemplo, um campo novo útil para o passageiro), atualize `docs/produto/api.md`, os schemas e o `erro.js` no mesmo PR.
5. **Endereço ou versão nova da API:** basta mudar `SPTRANS_BASE_URL` no `.env` se o formato for compatível.

A SPTrans simulada (`backend/tests/sptrans_simulada.py`, PR #114) também deve ganhar a fixture nova, para que os testes de aceitação continuem refletindo a API real.

## 4. Roteiro de evolução (ISS-35.2)

Prioridade definida pelo impacto no público-alvo (mapas de empatia: passageira idosa, passageiro com deficiência visual e passageiro habitual) e pelo esforço sobre a arquitetura atual.

| Prioridade | Evolução | US / issue | Esforço | Como encaixa na arquitetura |
| :--- | :--- | :--- | :--- | :--- |
| 1 | **Alto contraste e tipografia ampliada** | US09 · #33 | Baixo | Um segundo conjunto de design tokens (`frontend/src/tokens/tokens.css`) aplicado por uma classe no `<html>`, com um botão de alternância sempre visível. Testes de contraste como os de `componentes.test.jsx` |
| 2 | **Navegação não dependente de cores** | US10 · #34 | Baixo | Revisar estados (chegando, desatualizado, erro) para sempre combinar ícone e texto. O `AvisoErro` já faz isso |
| 3 | **Leitura em áudio das informações** | US11 · #35 | Médio | Web Speech API (`speechSynthesis`) no frontend lendo a linha e a previsão, sem backend novo. Exige saída de áudio no hardware |
| 4 | **Correções conhecidas e dívida técnica** | #113, #80 | Baixo | Ver seção 5 (dados fixos na tela de detalhe, código morto) |
| 5 | **Vários pontos de ônibus (rede de totens)** | — | Médio | Cada totem já é configurado por `PARADA_CODIGO` e `TOTEM_IDENTIFICADOR`. Faltam: instalação padronizada (imagem do sistema), logs centralizados (enviar `log_consulta` para um servidor) e um painel de saúde dos totens |
| 6 | **Comandos de voz** | US12 · #36 | Alto | Hoje o navegador transcreve e preenche a busca. Evoluir para intenções ("quando passa o 8000?") exigiria o módulo de IA previsto na arquitetura inicial (STT + LLM no backend), com custo e privacidade a avaliar |
| 7 | **Pontos de referência da linha** | US13 · #37 | Médio | Enriquecer o itinerário do GTFS com pontos de interesse (dados abertos ou OSM) |
| 8 | **Sugerir linhas por destino** | US14 · #38 | Alto | Busca por destino no GTFS (`stop_times` + `trips`) cruzada com a previsão em tempo real |
| 9 | **Rotas multimodais** | US15 · #39 | Muito alto | Integração com metrô e trem (GTFS de outras operadoras) e um planejador de rotas. Provavelmente um serviço próprio |

## 5. Riscos conhecidos

| Risco | Probabilidade | Impacto | Mitigação atual | Próximo passo |
| :--- | :--- | :--- | :--- | :--- |
| **API Olho Vivo instável, mudar de formato ou bloquear o acesso** (em 29/11/2026 respondeu 403 da Cloudflare a partir de uma máquina de desenvolvimento; de outra rede, no mesmo dia, respondeu normalmente) | Média | Alto | Cache com fallback desatualizado (ADR-003), mensagens claras (ADR-004), teste de contrato | Rodar o contrato a partir da rede do totem. Registrar User-Agent e IP fixos junto à SPTrans, se necessário |
| Token expirado ou vazado | Baixa | Alto | Token só no `.env`, mascarado em logs e banco | Rotina 2.2 |
| GTFS desatualizado (linhas e paradas novas) | Média | Médio | Fallback para a Olho Vivo no itinerário | Rotina 2.5 trimestral |
| **Dados fixos no código exibidos ao passageiro**: na tela de detalhe, "Tarifa R$ 5,00" e "Intervalo médio" com padrão de 12 min, que a API não fornece | Alta | Médio | — | Remover ou tornar configurável na ISS-33 (#80) |
| Atalhos reservados do Chromium (`Ctrl+N`, `Ctrl+T`) abrem janelas no quiosque | Baixa (sem teclado físico) | Baixo | Flags de quiosque + reabertura automática | Sessão sem gerenciador de janelas e sem teclado físico |
| Hardware ou energia do totem | Média | Alto | systemd e autostart voltam sozinhos após o religamento | Nobreak e monitoramento remoto (evolução 5) |
| Política de uso dos tiles do OpenStreetMap | Baixa | Baixo | Zoom fixo e poucos tiles, com cache do navegador | Servidor de tiles próprio, se houver muitos totens |
| Cache em memória perdido ao reiniciar | Alta | Baixo | Repopula em segundos na próxima consulta | — |
| Privacidade de quem usa o totem | Baixa | Médio | Os logs não têm dado pessoal (só linha, estado e latência). A inatividade apaga a busca | Manter assim em qualquer evolução (voz e IA) |

## 6. Responsabilidades e registro

- Toda mudança passa por PR com **revisão de pelo menos uma pessoa e CI verde**, conforme a definição de pronto do projeto.
- Mudanças de contrato atualizam `docs/produto/api.md`. Mudanças de arquitetura atualizam `arquitetura.md` e ganham um ADR em `decisoes/`.
- Refatorações entram no relatório de refatorações (ISS-33), e defeitos corrigidos entram no roteiro de validação.
