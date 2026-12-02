import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { describe, it, expect, vi, afterEach } from 'vitest'
import { ListaCiclica } from '../src/componentes/totem/ListaCiclica'

const LINHAS = ['A', 'B', 'C', 'D', 'E', 'F', 'G'].map((nome) => ({ nome }))

function montar({ itens = LINHAS, ...props } = {}) {
  const aoMover = vi.fn()
  const aoClicar = vi.fn()
  render(
    <ListaCiclica
      itens={itens}
      chave={(item) => item.nome}
      renderizarItem={(item) => (
        <button onClick={() => aoClicar(item.nome)}>{item.nome}</button>
      )}
      visiveis={5}
      aoMover={aoMover}
      rotulo="Linhas do ponto"
      {...props}
    />
  )
  const janela = screen.getByRole('list', { name: 'Linhas do ponto' })
  janela.setPointerCapture = vi.fn()
  janela.releasePointerCapture = vi.fn()
  return { janela, aoMover, aoClicar }
}

// Itens visíveis para leitores de tela, na ordem
const visiveis = () =>
  screen.getAllByRole('listitem').map((item) => item.textContent)

// Espera o encaixe terminar e a lista voltar ao repouso
// (sem animação e sem os itens extras do movimento), não só os itens certos à vista
const repouso = (esperado) =>
  waitFor(
    () => {
      expect(visiveis()).toEqual(esperado)
      expect(screen.getAllByRole('listitem', { hidden: true })).toHaveLength(
        esperado.length
      )
      expect(
        document.querySelector('.viasp-lista-ciclica__trilho--animando')
      ).toBeNull()
    },
    { timeout: 1500 }
  )

const mouse = (y, extra = {}) => ({
  pointerType: 'mouse',
  button: 0,
  pointerId: 1,
  clientY: y,
  ...extra,
})

// Cada item tem 100px de passo: o topo é a posição dele entre os irmãos
function simularAlturas() {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(
    function () {
      const irmaos = this.parentElement
        ? [...this.parentElement.children]
        : [this]
      const top = irmaos.indexOf(this) * 100
      return { top, bottom: top + 90, left: 0, right: 100, height: 90 }
    }
  )
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('ListaCiclica', () => {
  it('lista curta mostra todos os itens, sem dica e sem girar', () => {
    const { janela, aoMover } = montar({ itens: LINHAS.slice(0, 3) })
    expect(visiveis()).toEqual(['A', 'B', 'C'])
    expect(screen.queryByText(/Arraste para ver/)).not.toBeInTheDocument()

    fireEvent.keyDown(janela, { key: 'ArrowDown' })
    fireEvent.wheel(janela, { deltaY: 100 })
    fireEvent.pointerDown(janela, mouse(300))
    expect(visiveis()).toEqual(['A', 'B', 'C'])
    expect(aoMover).toHaveBeenLastCalledWith(0)
  })

  it('a dica diz quantas linhas ficaram fora da janela', () => {
    montar()
    expect(
      screen.getByText('Arraste para ver as outras 2 linhas')
    ).toBeInTheDocument()
    expect(visiveis()).toEqual(['A', 'B', 'C', 'D', 'E'])
  })

  it('a dica usa o singular quando falta uma linha', () => {
    montar({ itens: LINHAS.slice(0, 6) })
    expect(
      screen.getByText('Arraste para ver a outra linha')
    ).toBeInTheDocument()
  })

  it('as setas do teclado giram a lista nos dois sentidos', async () => {
    const { janela, aoMover } = montar({ voltarAoInicioMs: 0 })

    fireEvent.keyDown(janela, { key: 'ArrowDown' })
    expect(aoMover).toHaveBeenLastCalledWith(1)
    await repouso(['B', 'C', 'D', 'E', 'F'])

    fireEvent.keyDown(janela, { key: 'ArrowUp' })
    await repouso(['A', 'B', 'C', 'D', 'E'])

    // Antes do primeiro vem o último
    fireEvent.keyDown(janela, { key: 'ArrowUp' })
    expect(aoMover).toHaveBeenLastCalledWith(6)
    await repouso(['G', 'A', 'B', 'C', 'D'])

    fireEvent.keyDown(janela, { key: 'Enter' })
    expect(visiveis()).toEqual(['G', 'A', 'B', 'C', 'D'])
  })

  it('a roda do mouse gira a lista e ignora movimentos mínimos', async () => {
    const { janela, aoMover } = montar({ voltarAoInicioMs: 0 })

    fireEvent.wheel(janela, { deltaY: 2 })
    expect(aoMover).toHaveBeenLastCalledWith(0)

    fireEvent.wheel(janela, { deltaY: 60 })
    expect(aoMover).toHaveBeenLastCalledWith(1)
    await repouso(['B', 'C', 'D', 'E', 'F'])

    fireEvent.wheel(janela, { deltaY: -60 })
    await repouso(['A', 'B', 'C', 'D', 'E'])
  })

  it('não aceita outro movimento enquanto anima', async () => {
    const { janela, aoMover } = montar({ voltarAoInicioMs: 0 })
    fireEvent.keyDown(janela, { key: 'ArrowDown' })
    await waitFor(() =>
      expect(
        janela.querySelector('.viasp-lista-ciclica__trilho--animando')
      ).not.toBeNull()
    )
    fireEvent.keyDown(janela, { key: 'ArrowDown' })
    await repouso(['B', 'C', 'D', 'E', 'F'])
    expect(aoMover).toHaveBeenLastCalledWith(1)
  })

  it('o fim da transição encerra o encaixe', async () => {
    const { janela } = montar({ voltarAoInicioMs: 0 })
    fireEvent.keyDown(janela, { key: 'ArrowDown' })
    const trilho = janela.querySelector('.viasp-lista-ciclica__trilho')
    await waitFor(() =>
      expect(trilho).toHaveClass('viasp-lista-ciclica__trilho--animando')
    )
    // Transição de um filho não conta
    fireEvent.transitionEnd(trilho.firstChild)
    expect(trilho).toHaveClass('viasp-lista-ciclica__trilho--animando')

    fireEvent.transitionEnd(trilho)
    expect(trilho).not.toHaveClass('viasp-lista-ciclica__trilho--animando')
    expect(visiveis()).toEqual(['B', 'C', 'D', 'E', 'F'])
  })

  it('volta sozinha ao primeiro item depois de um tempo parada', async () => {
    const { janela, aoMover } = montar({ voltarAoInicioMs: 300 })
    fireEvent.keyDown(janela, { key: 'ArrowDown' })
    await repouso(['B', 'C', 'D', 'E', 'F'])

    await repouso(['A', 'B', 'C', 'D', 'E'])
    expect(aoMover).toHaveBeenLastCalledWith(0)
  })

  it('arrastar para cima gira a lista e engole o clique de soltar', async () => {
    simularAlturas()
    const { janela, aoMover, aoClicar } = montar({ voltarAoInicioMs: 0 })

    fireEvent.pointerDown(janela, mouse(300))
    fireEvent.pointerMove(janela, mouse(290))
    expect(janela.setPointerCapture).toHaveBeenCalledWith(1)
    // Mais de um item inteiro: a lista gira durante o arraste
    fireEvent.pointerMove(janela, mouse(150))
    expect(aoMover).toHaveBeenLastCalledWith(1)
    fireEvent.pointerUp(janela, mouse(150))
    expect(janela.releasePointerCapture).toHaveBeenCalledWith(1)

    // Soltou passado de um terço do passo: encaixa no item seguinte
    expect(aoMover).toHaveBeenLastCalledWith(2)
    await repouso(['C', 'D', 'E', 'F', 'G'])

    fireEvent.click(screen.getByText('C'))
    expect(aoClicar).not.toHaveBeenCalled()
    fireEvent.click(screen.getByText('C'))
    expect(aoClicar).toHaveBeenCalledWith('C')
  })

  it('arrastar para baixo volta itens e um arraste curto se desfaz', async () => {
    simularAlturas()
    const { janela, aoMover } = montar({ voltarAoInicioMs: 0 })

    fireEvent.pointerDown(janela, mouse(100))
    fireEvent.pointerMove(janela, mouse(150))
    fireEvent.pointerMove(janela, mouse(260))
    expect(aoMover).toHaveBeenLastCalledWith(6)
    fireEvent.pointerUp(janela, mouse(260))
    expect(aoMover).toHaveBeenLastCalledWith(5)
    await repouso(['F', 'G', 'A', 'B', 'C'])

    // Menos de um terço do passo: volta para onde estava
    fireEvent.pointerDown(janela, mouse(100))
    fireEvent.pointerMove(janela, mouse(120))
    fireEvent.pointerUp(janela, mouse(120))
    await repouso(['F', 'G', 'A', 'B', 'C'])
    expect(aoMover).toHaveBeenLastCalledWith(5)
  })

  it('ignora botão direito, toque parado, outro ponteiro e cancelamento', async () => {
    simularAlturas()
    const { janela, aoMover, aoClicar } = montar({ voltarAoInicioMs: 0 })

    fireEvent.pointerDown(janela, mouse(300, { button: 2 }))
    fireEvent.pointerMove(janela, mouse(100))
    expect(janela.setPointerCapture).not.toHaveBeenCalled()

    // Movimento abaixo do limiar não vira arraste e mantém o clique
    fireEvent.pointerDown(janela, mouse(300, { pointerType: 'touch' }))
    fireEvent.pointerMove(janela, mouse(296, { pointerType: 'touch' }))
    fireEvent.pointerUp(janela, mouse(296, { pointerType: 'touch' }))
    fireEvent.click(screen.getByText('A'))
    expect(aoClicar).toHaveBeenCalledWith('A')

    fireEvent.pointerDown(janela, mouse(300))
    fireEvent.pointerMove(janela, mouse(100, { pointerId: 2 }))
    fireEvent.pointerCancel(janela, mouse(100, { pointerId: 2 }))
    expect(visiveis()).toEqual(['A', 'B', 'C', 'D', 'E'])
    expect(aoMover).toHaveBeenLastCalledWith(0)
  })
})
