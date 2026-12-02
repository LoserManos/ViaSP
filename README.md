## Ponto de Ônibus Inteligente

Este repositório contém a documentação e o desenvolvimento do projeto de um totem interativo de transporte urbano para pontos de ônibus de São Paulo.

Documentação principal:

- [Enunciado do trabalho em Markdown](docs/enunciado/enunciado-trabalho.md)
- [Enunciado original em DOCX](docs/enunciado/enunciado-trabalho.docx)
- [Entrega 1: definição do problema, API e planejamento inicial](docs/entregas/entrega-1.md)
- [Entrega 2: especificação de requisitos e prototipação](docs/entregas/entrega-2.md)
- [Entrega 3: implementação e testes](docs/entregas/entrega-3.md)
- [**Entrega 5: apresentação final e relatório final**](docs/entregas/entrega-5.md)
- [Proposta resumida do projeto](docs/produto/projeto.md)
- [Backlog inicial de funcionalidades](docs/produto/backlog.md)
- [Histórias de Usuário (User Stories)](docs/produto/user-stories/README.md)
- [Protótipo da interface no Figma](https://www.figma.com/make/WtNvsx4issZQuN7pLBnpF7/Identidade-visual-do-totem?p=f&fullscreen=1)
- [Definição de tecnologias](docs/produto/tecnologias.md)
- [Arquitetura (como construída), componentes e implantação](docs/produto/arquitetura.md)
- [Decisões de arquitetura (ADRs)](docs/produto/decisoes/README.md)
- [Plano de manutenção e evolução](docs/produto/manutencao-e-evolucao.md)
- [Mapa de empatia do passageiro](docs/produto/mapa-de-empatia/mapa-transeunte.md)
- [Mapa de empatia do passageiro com deficiência visual](docs/produto/mapa-de-empatia/mapa-transeunte-deficiente-visual.md)
- [Mapa de empatia da passageira idosa](docs/produto/mapa-de-empatia/mapa-transeunte-idoso.md)
- [Ferramentas para gestão do projeto](docs/gestao/ferramentas-para-gestao.md)
- [Documentação e instruções do Backend (`backend/README.md`)](backend/README.md)
- [Plano de testes](docs/qualidade/plano-de-testes.md)
- [Relatório de testes](docs/qualidade/relatorio-de-testes.md)
- [Roteiro de validação do MVP](docs/qualidade/roteiro-validacao-mvp.md)
- [Relatório de refatorações](docs/qualidade/relatorio-de-refatoracoes.md)
- [Instalação e execução no totem (modo quiosque)](docs/produto/instalacao.md)

## O que o totem faz (MVP, Entrega 3)

O totem mostra as linhas que passam no ponto configurado e seus sentidos, permite buscar uma linha pelo teclado virtual, exibe o itinerário com "Você está aqui", as previsões de chegada em tempo real da API Olho Vivo (SPTrans) com o horário da última atualização, o mapa do ponto e mensagens claras com "Tentar novamente" quando algo falha. Depois de um tempo sem uso, ele volta sozinho à tela inicial. As US09 a US15 (acessibilidade avançada, voz e rotas) estão no [plano de evolução](docs/produto/manutencao-e-evolucao.md).

## Como rodar

**Pré-requisitos:** Python 3.12+, Node.js 22+ e um token da [API Olho Vivo](https://www.sptrans.com.br/desenvolvedores/).

```bash
# Backend (terminal 1)
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements-dev.txt
cp .env.example .env               # preencha SPTRANS_TOKEN e PARADA_CODIGO
python -m app --dev                # API em http://localhost:8000 (docs em /docs)

# Frontend (terminal 2)
cd frontend
npm ci
npm run dev                        # totem em http://localhost:5173
```

- **Sem token ou sem backend:** `VITE_USAR_MOCKS=true npm run dev` usa dados de exemplo.
- **No totem (produção, um comando):** `infra/totem/iniciar.sh --quiosque`. Veja a [instalação](docs/produto/instalacao.md).
- **Testes:** `cd backend && pytest --cov` · `cd frontend && npm run test:cobertura` · `cd frontend && npm run test:e2e` (aceitação com Playwright). Veja o [plano de testes](docs/qualidade/plano-de-testes.md).
- **Onde mexer no código:** veja a [arquitetura, seção 7](docs/produto/arquitetura.md#7-como-rodar-e-onde-mexer).
