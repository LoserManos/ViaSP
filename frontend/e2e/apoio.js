import { expect } from '@playwright/test'
import { URL_SPTRANS_SIMULADA } from '../playwright.config.js'

const PNG_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64'
)

/** Troca o comportamento da SPTrans simulada (normal, sem_previsao, indisponivel, ...). */
export async function modoSPTrans(request, modo) {
  const resposta = await request.put(
    `${URL_SPTRANS_SIMULADA}/controle/modo/${modo}`
  )
  expect(resposta.ok()).toBeTruthy()
}

/** Tiles do OpenStreetMap respondidos localmente: o teste não depende da internet. */
export async function tilesOffline(page) {
  await page.route(/tile\.openstreetmap\.org/, (rota) =>
    rota.fulfill({ status: 200, contentType: 'image/png', body: PNG_1X1 })
  )
}

/** Abre o totem e espera a lista de linhas do ponto. */
export async function abrirTotem(page) {
  await tilesOffline(page)
  await page.goto('/')
  await expect(page.getByText('Olá! Aonde vamos?')).toBeVisible()
  await expect(
    page.getByRole('button', { name: /ver detalhes da linha/i }).first()
  ).toBeVisible()
}
