import { defineConfig, devices } from '@playwright/test'
import os from 'node:os'
import path from 'node:path'

// Testes de aceitação (ISS-31): build de produção servido pelo backend real,
// com a SPTrans simulada (backend/tests/sptrans_simulada.py) no lugar da Olho Vivo.
const PYTHON = process.env.PYTHON || 'python3'
const PORTA_BACKEND = 8010
const PORTA_SPTRANS = 9101
const BANCO = path.join(os.tmpdir(), `viasp-e2e-${process.pid}.db`)

export const URL_SPTRANS_SIMULADA = `http://127.0.0.1:${PORTA_SPTRANS}`

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  timeout: 60_000,
  use: {
    baseURL: `http://127.0.0.1:${PORTA_BACKEND}`,
    viewport: { width: 1440, height: 900 },
    trace: 'retain-on-failure',
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      command: `${PYTHON} -m tests.sptrans_simulada --porta ${PORTA_SPTRANS} --atraso-lento 40`,
      cwd: '../backend',
      url: `${URL_SPTRANS_SIMULADA}/controle/modo`,
      reuseExistingServer: false,
      timeout: 30_000,
    },
    {
      command: `${PYTHON} -m app --porta ${PORTA_BACKEND}`,
      cwd: '../backend',
      url: `http://127.0.0.1:${PORTA_BACKEND}/api/saude`,
      reuseExistingServer: false,
      timeout: 60_000,
      env: {
        SPTRANS_BASE_URL: `${URL_SPTRANS_SIMULADA}/v2.1`,
        SPTRANS_TOKEN: 'token-e2e',
        SPTRANS_TIMEOUT_SEGUNDOS: '3',
        PARADA_CODIGO: '440016921',
        TOTEM_IDENTIFICADOR: 'totem-e2e',
        GTFS_CAMINHO: 'tests/fixtures/gtfs_itinerario',
        BANCO_CAMINHO: BANCO,
        FRONTEND_DIST_CAMINHO: '../frontend/dist',
        CACHE_TTL_LINHAS_SEGUNDOS: '0',
        CACHE_TTL_PARADAS_SEGUNDOS: '0',
        CACHE_TTL_PREVISOES_SEGUNDOS: '0',
      },
    },
  ],
})
