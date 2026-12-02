import { test, expect } from '@playwright/test'
import { abrirTotem, modoSPTrans } from './apoio.js'

// Cenários de aceitação das US01 a US04 (ISS-31.2). Os IDs (01.1, 02.3...)
// são os critérios da matriz em docs/qualidade/plano-de-testes.md.

const linhas = (page) =>
  page.getByRole('button', { name: /ver detalhes da linha/i })

const teclado = (page) =>
  page.getByRole('region', { name: /teclado virtual do totem/i })

test.beforeEach(async ({ request }) => {
  await modoSPTrans(request, 'normal')
})

test.describe('US01: linhas disponíveis no ponto e seus sentidos', () => {
  test('US01 (01.1): a tela inicial lista as linhas do ponto', async ({
    page,
  }) => {
    await abrirTotem(page)

    await expect(linhas(page).first()).toBeVisible()
    expect(await linhas(page).count()).toBeGreaterThanOrEqual(5)
    await expect(page.getByText('702C-10').first()).toBeVisible()
  })

  test('US01 (01.2): cada linha informa o sentido, de origem a destino', async ({
    page,
  }) => {
    await abrirTotem(page)

    // O sentido saiu do texto visível da lista e fica no rótulo acessível da linha
    await expect(
      page.getByRole('button', {
        name: /sentido JD\. BONFIGLIOLI → METRÔ BELÉM/i,
      })
    ).toBeVisible()
  })

  test('US01 (01.3): sem ônibus a caminho, as linhas do ponto aparecem como "Sem previsão", sem erro', async ({
    page,
    request,
  }) => {
    await modoSPTrans(request, 'sem_previsao')
    await abrirTotem(page)

    // As linhas vêm da malha do GTFS (ADR-001), mesmo sem ônibus a caminho
    await expect(page.getByText('8000-10').first()).toBeVisible()
    await expect(page.getByText('702C-10').first()).toBeVisible()
    await expect(page.getByText('Sem previsão').first()).toBeVisible()
    await expect(page.getByRole('alert')).toHaveCount(0)
  })
})

test.describe('US02: busca rápida por toque e teclado virtual', () => {
  test('US02 (02.1): o teclado virtual abre ao tocar na busca e fecha em "Ocultar"', async ({
    page,
  }) => {
    await abrirTotem(page)

    await page.getByRole('textbox', { name: /buscar linha/i }).click()
    await expect(teclado(page)).toBeVisible()

    await teclado(page).getByRole('button', { name: 'Ocultar teclado' }).click()
    await expect(teclado(page)).toBeHidden()
  })

  test('US02 (02.2): digitar no teclado virtual filtra as linhas pelo número', async ({
    page,
  }) => {
    await abrirTotem(page)
    await page.getByRole('textbox', { name: /buscar linha/i }).click()

    for (const tecla of ['7', '0', '2']) {
      await teclado(page)
        .getByRole('button', { name: `Tecla ${tecla}` })
        .click()
    }

    await expect(
      page.getByRole('textbox', { name: /buscar linha/i })
    ).toHaveValue('702')
    await expect(
      page.getByRole('button', { name: /ver detalhes da linha 8705-10/i })
    ).toHaveCount(0)
    for (const nome of await linhas(page).evaluateAll((els) =>
      els.map((e) => e.getAttribute('aria-label'))
    )) {
      expect(nome).toMatch(/linha 702/i)
    }
  })

  test('US02 (02.3): busca sem resultado informa e "Limpar busca" apaga o termo', async ({
    page,
  }) => {
    await abrirTotem(page)
    const campo = page.getByRole('textbox', { name: /buscar linha/i })

    await campo.fill('9999')
    await expect(page.getByText('Nenhuma linha encontrada')).toBeVisible()

    await page
      .locator('main')
      .getByRole('button', { name: 'Limpar busca' })
      .last()
      .click()
    await expect(campo).toHaveValue('')
    await expect(linhas(page).first()).toBeVisible()
  })

  test('US02 (02.4): tocar em uma linha abre o detalhe dela', async ({
    page,
  }) => {
    await abrirTotem(page)

    await page
      .getByRole('button', { name: /ver detalhes da linha 702C-10/i })
      .click()

    await expect(
      page.getByRole('heading', { name: 'Destino: METRÔ BELÉM' })
    ).toBeVisible()
  })
})

test.describe('US03: itinerário simplificado, destino e paradas', () => {
  test('US03 (03.1): o detalhe mostra número, destino e sentido da linha', async ({
    page,
  }) => {
    await abrirTotem(page)
    await page
      .getByRole('button', { name: /ver detalhes da linha 702C-10/i })
      .click()

    await expect(page.locator('.line-code')).toHaveText('702C-10')
    await expect(
      page.getByRole('heading', { name: 'Destino: METRÔ BELÉM' })
    ).toBeVisible()
  })

  test('US03 (03.2): o itinerário mostra as paradas e marca "Você está aqui" na parada do totem', async ({
    page,
  }) => {
    await abrirTotem(page)
    await page
      .getByRole('button', { name: /ver detalhes da linha 702C-10/i })
      .click()

    const paradas = page.locator('.line-stops > li')
    await expect(paradas).toHaveCount(2)
    await expect(paradas.filter({ hasText: 'Você está aqui' })).toContainText(
      'Av. Paulista, 2027'
    )
    await expect(paradas.last()).toContainText('Vila Madalena')
  })

  test('US03 (03.3): o botão Voltar leva de volta à tela inicial', async ({
    page,
  }) => {
    await abrirTotem(page)
    await page
      .getByRole('button', { name: /ver detalhes da linha 702C-10/i })
      .click()

    await page
      .getByRole('button', { name: /voltar para a lista de linhas/i })
      .click()

    await expect(page.getByText('Olá! Aonde vamos?')).toBeVisible()
  })

  test('US03 (03.4): falha ao carregar o itinerário mostra aviso e "Tentar novamente" recupera', async ({
    page,
    request,
  }) => {
    await abrirTotem(page)
    await modoSPTrans(request, 'indisponivel')

    // 8705-10 não está no GTFS de teste: o itinerário vem da SPTrans
    await page
      .getByRole('button', { name: /ver detalhes da linha 8705-10/i })
      .click()
    const aviso = page
      .getByRole('alert')
      .filter({ hasText: 'Previsões indisponíveis' })
      .first()
    await expect(aviso).toBeVisible()

    await modoSPTrans(request, 'normal')
    await page
      .locator('.line-diagram-wrap')
      .getByRole('button', { name: /tentar novamente/i })
      .click()

    await expect(
      page.locator('.line-stops > li').filter({ hasText: 'BABY BARIONY C/B' })
    ).toBeVisible()
    await expect(
      page.locator('.line-diagram-wrap').getByRole('alert')
    ).toHaveCount(0)
  })
})

test.describe('US04: retorno automático à tela inicial por inatividade', () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.install()
  })

  test('US04 (04.1, 04.4): sem interação, o detalhe avisa e volta à tela inicial', async ({
    page,
  }) => {
    await abrirTotem(page)
    await page
      .getByRole('button', { name: /ver detalhes da linha 702C-10/i })
      .click()
    await expect(
      page.getByRole('heading', { name: 'Destino: METRÔ BELÉM' })
    ).toBeVisible()

    await page.clock.fastForward('00:51')
    await expect(
      page.getByRole('alertdialog', { name: /ainda está por aí/i })
    ).toBeVisible()

    await page.clock.fastForward('00:10')
    await expect(page.getByText('Olá! Aonde vamos?')).toBeVisible()
    await expect(page.getByRole('alertdialog')).toHaveCount(0)
  })

  test('US04 (04.2): qualquer toque durante o aviso cancela o retorno', async ({
    page,
  }) => {
    await abrirTotem(page)
    await page
      .getByRole('button', { name: /ver detalhes da linha 702C-10/i })
      .click()

    await page.clock.fastForward('00:55')
    await page.getByRole('button', { name: /continuar aqui/i }).click()
    await expect(page.getByRole('alertdialog')).toHaveCount(0)

    await page.clock.fastForward('00:30')
    await expect(
      page.getByRole('heading', { name: 'Destino: METRÔ BELÉM' })
    ).toBeVisible()
  })

  test('US04 (04.3): a busca digitada é apagada ao voltar por inatividade', async ({
    page,
  }) => {
    await abrirTotem(page)
    const campo = page.getByRole('textbox', { name: /buscar linha/i })
    await campo.fill('702')
    await expect(campo).toHaveValue('702')

    await page.clock.fastForward('01:05')

    await expect(campo).toHaveValue('')
    await expect(teclado(page)).toBeHidden()
  })
})
