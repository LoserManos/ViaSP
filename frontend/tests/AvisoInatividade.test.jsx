import { render, screen, fireEvent } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import { AvisoInatividade } from '../src/componentes/feedback/AvisoInatividade'

describe('Componente: AvisoInatividade (US04 / ISS-21.2)', () => {
  it('anuncia o retorno como diálogo de alerta com a contagem regressiva', () => {
    render(<AvisoInatividade segundosRestantes={8} aoContinuar={vi.fn()} />)

    const dialogo = screen.getByRole('alertdialog', {
      name: /ainda está por aí/i,
    })
    expect(dialogo).toHaveAccessibleDescription(
      'Voltando para o início em 8 segundos.'
    )
  })

  it('usa o singular no último segundo', () => {
    render(<AvisoInatividade segundosRestantes={1} aoContinuar={vi.fn()} />)

    expect(
      screen.getByText('Voltando para o início em 1 segundo.')
    ).toBeInTheDocument()
  })

  it('"Continuar aqui" e o toque fora do cartão cancelam o retorno', () => {
    const aoContinuar = vi.fn()
    const { container } = render(
      <AvisoInatividade segundosRestantes={5} aoContinuar={aoContinuar} />
    )

    fireEvent.click(screen.getByRole('button', { name: /continuar aqui/i }))
    expect(aoContinuar).toHaveBeenCalled()

    aoContinuar.mockClear()
    fireEvent.click(container.querySelector('.viasp-aviso-inatividade'))
    expect(aoContinuar).toHaveBeenCalledTimes(1)
  })
})
