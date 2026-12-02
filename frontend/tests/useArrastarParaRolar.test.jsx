import { render, screen, fireEvent } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import { useArrastarParaRolar } from '../src/hooks/useArrastarParaRolar'

function Lista({ aoClicar }) {
  const arrastar = useArrastarParaRolar()
  return (
    <div data-testid="lista" {...arrastar}>
      <button onClick={aoClicar}>Linha 8012-10</button>
    </div>
  )
}

function montar() {
  const aoClicar = vi.fn()
  render(<Lista aoClicar={aoClicar} />)
  const lista = screen.getByTestId('lista')
  lista.scrollTop = 100
  lista.setPointerCapture = vi.fn()
  lista.releasePointerCapture = vi.fn()
  return { lista, aoClicar, botao: screen.getByRole('button') }
}

const mouse = (y, extra = {}) => ({
  pointerType: 'mouse',
  button: 0,
  pointerId: 1,
  clientY: y,
  ...extra,
})

describe('Hook: useArrastarParaRolar', () => {
  it('arrastar com o mouse rola a lista e ignora o clique de soltar', () => {
    const { lista, aoClicar, botao } = montar()

    fireEvent.pointerDown(lista, mouse(200))
    fireEvent.pointerMove(lista, mouse(150))
    expect(lista.scrollTop).toBe(150)
    expect(lista.setPointerCapture).toHaveBeenCalledWith(1)

    fireEvent.pointerUp(lista, mouse(150))
    expect(lista.releasePointerCapture).toHaveBeenCalledWith(1)

    fireEvent.click(botao)
    expect(aoClicar).not.toHaveBeenCalled()

    fireEvent.click(botao)
    expect(aoClicar).toHaveBeenCalledTimes(1)
  })

  it('movimento menor que o limiar não rola e mantém o clique', () => {
    const { lista, aoClicar, botao } = montar()

    fireEvent.pointerDown(lista, mouse(200))
    fireEvent.pointerMove(lista, mouse(197))
    fireEvent.pointerUp(lista, mouse(197))

    expect(lista.scrollTop).toBe(100)
    expect(lista.releasePointerCapture).not.toHaveBeenCalled()
    fireEvent.click(botao)
    expect(aoClicar).toHaveBeenCalledTimes(1)
  })

  it('toque e botão direito ficam com a rolagem nativa', () => {
    const { lista } = montar()

    fireEvent.pointerDown(lista, mouse(200, { pointerType: 'touch' }))
    fireEvent.pointerMove(lista, mouse(100, { pointerType: 'touch' }))
    fireEvent.pointerDown(lista, mouse(200, { button: 2 }))
    fireEvent.pointerMove(lista, mouse(100, { button: 2 }))

    expect(lista.scrollTop).toBe(100)
  })

  it('ignora o movimento de outro ponteiro', () => {
    const { lista } = montar()

    fireEvent.pointerDown(lista, mouse(200))
    fireEvent.pointerMove(lista, mouse(100, { pointerId: 2 }))
    fireEvent.pointerCancel(lista, mouse(100))

    expect(lista.scrollTop).toBe(100)
  })
})
