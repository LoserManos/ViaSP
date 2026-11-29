import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { ativarModoQuiosque } from '../src/quiosque'

function disparar(alvo, evento) {
  alvo.dispatchEvent(evento)
  return evento.defaultPrevented
}

describe('Modo quiosque do totem (ISS-22.2)', () => {
  let desativar

  beforeEach(() => {
    document.body.innerHTML =
      '<p id="texto">Linha 8012-10</p><input id="busca" />'
    desativar = ativarModoQuiosque(document)
  })

  afterEach(() => {
    desativar()
    document.body.innerHTML = ''
  })

  it('marca o documento com a classe de quiosque e a remove ao desativar', () => {
    expect(document.documentElement).toHaveClass('viasp-quiosque')
    desativar()
    expect(document.documentElement).not.toHaveClass('viasp-quiosque')
    desativar = ativarModoQuiosque(document)
  })

  it('bloqueia o menu de contexto (toque longo / clique direito)', () => {
    const texto = document.getElementById('texto')
    expect(
      disparar(
        texto,
        new MouseEvent('contextmenu', { bubbles: true, cancelable: true })
      )
    ).toBe(true)
  })

  it('bloqueia arrastar elementos da tela', () => {
    const texto = document.getElementById('texto')
    expect(
      disparar(
        texto,
        new Event('dragstart', { bubbles: true, cancelable: true })
      )
    ).toBe(true)
  })

  it('bloqueia seleção de texto fora dos campos, mas permite no campo de busca', () => {
    const texto = document.getElementById('texto')
    const busca = document.getElementById('busca')

    expect(
      disparar(
        texto,
        new Event('selectstart', { bubbles: true, cancelable: true })
      )
    ).toBe(true)
    expect(
      disparar(
        busca,
        new Event('selectstart', { bubbles: true, cancelable: true })
      )
    ).toBe(false)
  })

  it('bloqueia zoom por Ctrl + roda do mouse e deixa a rolagem normal passar', () => {
    expect(
      disparar(
        document,
        new WheelEvent('wheel', { ctrlKey: true, cancelable: true })
      )
    ).toBe(true)
    expect(
      disparar(document, new WheelEvent('wheel', { cancelable: true }))
    ).toBe(false)
  })

  it.each(['+', '-', '=', '0'])(
    'bloqueia zoom pelo atalho Ctrl + "%s" e não afeta a digitação comum',
    (tecla) => {
      expect(
        disparar(
          document,
          new KeyboardEvent('keydown', {
            key: tecla,
            ctrlKey: true,
            cancelable: true,
          })
        )
      ).toBe(true)
      expect(
        disparar(
          document,
          new KeyboardEvent('keydown', { key: tecla, cancelable: true })
        )
      ).toBe(false)
    }
  )
})
