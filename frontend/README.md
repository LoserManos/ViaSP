# Frontend — ViaSP

Interface do totem em **React 19 + Vite**. Arquitetura e estrutura de pastas: [docs/produto/arquitetura.md](../docs/produto/arquitetura.md#4-frontend).

## Rodando

```bash
npm ci
npm run dev                         # http://localhost:5173 (encaminha /api para o backend em :8000)
VITE_USAR_MOCKS=true npm run dev    # sem backend, com dados de exemplo
npm run build                       # build de produção em dist/ (servido pelo backend no totem)
```

Variáveis de ambiente (aplicadas no build) em `.env.example`: `VITE_API_URL`, `VITE_USAR_MOCKS`, `VITE_API_TIMEOUT_MS`, `VITE_INATIVIDADE_SEGUNDOS`. A descrição de cada uma está na [instalação](../docs/produto/instalacao.md#42-frontend-frontendenv-aplicadas-no-build).

## Testes e qualidade

```bash
npm run lint && npm run format:check
npm test                            # Vitest (componentes, hooks, serviços e telas)
npm run test:cobertura              # com cobertura e as metas do plano de testes
npx playwright install chromium     # uma vez
PYTHON=../backend/.venv/bin/python npm run test:e2e   # aceitação ponta a ponta (US01 a US08)
```

Os testes de aceitação sobem sozinhos a SPTrans simulada e o backend servindo o build. Veja o [plano de testes](../docs/qualidade/plano-de-testes.md).
