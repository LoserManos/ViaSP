import { test, expect } from '@playwright/test'
import { abrirTotem, modoSPTrans } from './apoio.js'

// Cenários de aceitação das US05 a US08 (ISS-31.3), incluindo falha com nova
// tentativa. Os IDs são os critérios da matriz em docs/qualidade/plano-de-testes.md.

const TERMOS_TECNICOS =
  /\b(api|backend|token|http|timeout|servidor|cache|50\d|40\d)\b/i

const painel = (page) => page.locator('aside.line-panel')

async function abrirDetalhe(page, numero = '702C-10') {
  await page
    .getByRole('button', {
      name: new RegExp(`ver detalhes da linha ${numero}`, 'i'),
    })
    .click()
  await expect(
    page.getByRole('button', { name: /voltar para a lista de linhas/i })
  ).toBeVisible()
}

test.beforeEach(async ({ request }) => {
  await modoSPTrans(request, 'normal')
})

test.describe('US05: localização do ponto no mapa', () => {
  test('US05 (05.1): o mapa mostra a posição do totem', async ({ page }) => {
    await abrirTotem(page)

    await page.getByRole('button', { name: /ver mapa dos arredores/i }).click()

    await expect(page.getByText('LOCAL DO TOTEM')).toBeVisible()
    await expect(page.locator('.leaflet-container')).toBeVisible()
    await expect(page.locator('.leaflet-marker-icon').first()).toBeVisible()
  })

  test('US05 (05.2): com a SPTrans fora do ar, o mapa continua mostrando onde fica o ponto', async ({
    page,
    request,
  }) => {
    await abrirTotem(page)
    await modoSPTrans(request, 'indisponivel')

    await page.getByRole('button', { name: /ver mapa dos arredores/i }).click()

    await expect(page.getByText('LOCAL DO TOTEM')).toBeVisible()
    await expect(page.locator('.leaflet-marker-icon').first()).toBeVisible()
  })
})

test.describe('US06: previsão de chegada dos próximos ônibus', () => {
  test('US06 (06.1): o detalhe mostra o próximo ônibus e os seguintes em ordem', async ({
    page,
  }) => {
    await abrirTotem(page)
    await abrirDetalhe(page)

    await expect(
      painel(page).getByText('PRÓXIMO ÔNIBUS NESTA PARADA', { exact: false })
    ).toBeVisible()
    // A tela mostra no máximo três ônibus: o próximo, "Depois" e o 3º
    await expect(painel(page).getByText('22 min')).toBeVisible()
    const texto = await painel(page).innerText()
    const tempos = ['1 min', '11 min', '22 min'].map((t) => texto.indexOf(t))
    expect(tempos.every((i) => i >= 0)).toBeTruthy()
    expect([...tempos].sort((a, b) => a - b)).toEqual(tempos)
    expect(texto.indexOf('13:36')).toBeLessThan(texto.indexOf('13:47'))
  })

  test('US06 (06.2): as previsões se atualizam sozinhas a cada 30 s', async ({
    page,
  }) => {
    await page.clock.install()
    await abrirTotem(page)
    await abrirDetalhe(page)

    const novaConsulta = page.waitForRequest(
      /\/api\/previsoes\?codigo_linha=485/
    )
    await page.clock.fastForward('00:31')

    await novaConsulta
  })

  test('US06 (06.3): sem ônibus a caminho, mostra "Sem previsão" sem tratar como erro', async ({
    page,
    request,
  }) => {
    await abrirTotem(page)
    await modoSPTrans(request, 'sem_previsao')

    await abrirDetalhe(page)

    await expect(
      painel(page)
        .getByRole('status')
        .filter({ hasText: 'Sem previsão no momento' })
    ).toBeVisible()
    await expect(painel(page).getByRole('alert')).toHaveCount(0)
  })
})

test.describe('US07: horário da última atualização', () => {
  test('US07 (07.1): o horário da última atualização aparece na tela inicial e no detalhe', async ({
    page,
  }) => {
    await abrirTotem(page)
    await expect(page.getByText(/Atualizado em\s*:\s*13:25/)).toBeVisible()

    await abrirDetalhe(page)
    await expect(painel(page).getByText('Atualizado às 13:25')).toBeVisible()
  })

  test('US07 (07.2) / US08 (08.4): se a SPTrans cai, a última previsão continua na tela marcada como desatualizada', async ({
    page,
    request,
  }) => {
    await page.clock.install()
    await abrirTotem(page)
    await abrirDetalhe(page)
    await expect(painel(page).getByText('13:36')).toBeVisible()

    await modoSPTrans(request, 'indisponivel')
    await page.clock.fastForward('00:31')

    const aviso = painel(page)
      .getByRole('alert')
      .filter({ hasText: 'Previsões indisponíveis' })
    await expect(aviso).toBeVisible()
    await expect(aviso).toContainText(
      'últimas informações válidas (desatualizadas)'
    )
    await expect(painel(page).getByText('13:36')).toBeVisible()
  })
})

test.describe('US08: falhas, indisponibilidade e nova tentativa', () => {
  const FALHAS = [
    {
      nome: 'totem sem conexão com o backend',
      titulo: 'Sem conexão no momento',
      responder: (rota) => rota.abort('connectionrefused'),
    },
    {
      nome: 'consulta que demorou demais',
      titulo: 'A consulta demorou demais',
      responder: (rota) => rota.fulfill({ status: 504, body: '' }),
    },
    {
      nome: 'token da SPTrans recusado',
      titulo: 'Serviço temporariamente indisponível',
      responder: (rota) =>
        rota.fulfill({
          status: 502,
          contentType: 'application/json',
          body: JSON.stringify({
            codigo: 'erro_autenticacao',
            mensagem: 'Falha de autenticação com a SPTrans.',
            tentar_novamente: true,
          }),
        }),
    },
  ]

  for (const falha of FALHAS) {
    test(`US08 (08.1, 08.2): ${falha.nome} mostra "${falha.titulo}" em linguagem simples`, async ({
      page,
    }) => {
      await abrirTotem(page)
      await page.route(/\/api\/previsoes/, falha.responder)

      await abrirDetalhe(page)

      const aviso = painel(page)
        .getByRole('alert')
        .filter({ hasText: falha.titulo })
      await expect(aviso).toBeVisible()
      expect(await aviso.innerText()).not.toMatch(TERMOS_TECNICOS)
      await expect(
        aviso.getByRole('button', { name: /tentar novamente/i })
      ).toBeVisible()
    })
  }

  test('US08 (08.1): falha da SPTrans na tela inicial sem dado anterior mostra o aviso e "Tentar novamente"', async ({
    page,
  }) => {
    await page.route(/\/api\/linhas/, (rota) =>
      rota.fulfill({
        status: 503,
        contentType: 'application/json',
        body: JSON.stringify({
          codigo: 'sptrans_indisponivel',
          mensagem: 'SPTrans indisponível no momento. Tente novamente.',
          tentar_novamente: true,
        }),
      })
    )
    await page.goto('/')

    const aviso = page
      .getByRole('alert')
      .filter({ hasText: 'Previsões indisponíveis' })
    await expect(aviso).toBeVisible()
    expect(await aviso.innerText()).not.toMatch(TERMOS_TECNICOS)
  })

  test('US08 (08.3): "Tentar novamente" refaz a consulta e o aviso some quando a falha passa', async ({
    page,
  }) => {
    await abrirTotem(page)
    await page.route(/\/api\/previsoes/, (rota) =>
      rota.abort('connectionrefused')
    )
    await abrirDetalhe(page)
    const aviso = painel(page)
      .getByRole('alert')
      .filter({ hasText: 'Sem conexão no momento' })
    await expect(aviso).toBeVisible()

    await page.unroute(/\/api\/previsoes/)
    await aviso.getByRole('button', { name: /tentar novamente/i }).click()

    await expect(aviso).toHaveCount(0)
    await expect(painel(page).getByText('13:36')).toBeVisible()
  })

  test('US08 (08.5): parâmetro inválido devolve o erro padronizado, sem nova tentativa', async ({
    request,
  }) => {
    const resposta = await request.get('/api/previsoes?codigo_linha=abc')

    expect(resposta.status()).toBe(422)
    expect(await resposta.json()).toEqual({
      codigo: 'requisicao_invalida',
      mensagem: 'Parâmetros da requisição inválidos.',
      tentar_novamente: false,
    })
  })
})
