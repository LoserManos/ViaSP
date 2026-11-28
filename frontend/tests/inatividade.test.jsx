import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { describe, it, expect, beforeEach } from 'vitest'
import App from '../src/App'
import { definirModoMock } from '../src/servicos/api'

const TEMPO_MS = 1200
const AVISO_MS = 800

const renderizarApp = () =>
  render(<App tempoInatividadeMs={TEMPO_MS} avisoInatividadeMs={AVISO_MS} />)

const abrirDetalhe = async () => {
  await waitFor(() => {
    expect(screen.getByText(/8012-10/i)).toBeInTheDocument()
  })
  fireEvent.click(screen.getByRole('button', { name: /8012-10/i }))
  await waitFor(() => {
    expect(
      screen.getByRole('heading', { name: /aeroporto congonhas/i })
    ).toBeInTheDocument()
  })
}

describe('Retorno automático por inatividade (US04 / ISS-21)', () => {
  beforeEach(() => {
    definirModoMock(true)
  })

  it('avisa antes e volta à tela inicial quando o detalhe fica sem interação', async () => {
    renderizarApp()
    await abrirDetalhe()

    expect(
      await screen.findByRole('alertdialog', { name: /ainda está por aí/i })
    ).toBeInTheDocument()
    expect(screen.getByText(/voltando para o início em/i)).toBeInTheDocument()

    await waitFor(
      () => {
        expect(screen.getByText('Olá! Aonde vamos?')).toBeInTheDocument()
      },
      { timeout: 3000 }
    )
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  })

  it('"Continuar aqui" cancela o retorno e mantém a tela atual', async () => {
    renderizarApp()
    await abrirDetalhe()

    fireEvent.click(
      await screen.findByRole('button', { name: /continuar aqui/i })
    )
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: /aeroporto congonhas/i })
    ).toBeInTheDocument()
  })

  it('apaga a busca digitada ao voltar por inatividade', async () => {
    renderizarApp()
    await waitFor(() => {
      expect(screen.getByText(/8012-10/i)).toBeInTheDocument()
    })

    const campo = screen.getByRole('textbox', { name: /buscar linha/i })
    fireEvent.change(campo, { target: { value: '8012' } })
    expect(campo).toHaveValue('8012')

    await screen.findByRole('alertdialog')
    await waitFor(
      () => {
        expect(
          screen.getByRole('textbox', { name: /buscar linha/i })
        ).toHaveValue('')
      },
      { timeout: 3000 }
    )
    expect(
      screen.queryByRole('region', { name: /teclado virtual do totem/i })
    ).not.toBeInTheDocument()
  })

  it('não exibe aviso na tela inicial sem busca nem seleção', async () => {
    renderizarApp()
    await waitFor(() => {
      expect(screen.getByText(/8012-10/i)).toBeInTheDocument()
    })

    await new Promise((resolve) => setTimeout(resolve, TEMPO_MS + 300))
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  })
})
