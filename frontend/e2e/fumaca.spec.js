import { test, expect } from '@playwright/test'
import { abrirTotem, modoSPTrans } from './apoio.js'

test.beforeEach(async ({ request }) => {
  await modoSPTrans(request, 'normal')
})

test('ISS-31.1: o totem abre com o build de produção, o backend real e a SPTrans simulada', async ({
  page,
}) => {
  await abrirTotem(page)
  await expect(
    page.getByRole('heading', { name: 'Av. Paulista, 2027' })
  ).toBeVisible()
})
