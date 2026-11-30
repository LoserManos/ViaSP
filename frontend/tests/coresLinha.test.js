import { describe, it, expect } from 'vitest'
import { areaDaLinha, coresDaLinha } from '../src/servicos/coresLinha'

describe('coresLinha: cor da linha pela área da SPTrans', () => {
  it.each([
    ['175P-10', 1],
    ['2002-31', 2],
    ['3787-10', 3],
    ['407L-10', 4],
    ['5111-10', 5],
    ['6450-10', 6],
    ['715M-10', 7],
    ['875A-10', 8],
  ])('o primeiro dígito de %s indica a área %i', (numero, area) => {
    expect(areaDaLinha(numero)).toBe(area)
  })

  it('linhas noturnas usam o dígito depois do N', () => {
    expect(areaDaLinha('N841-11')).toBe(8)
    expect(areaDaLinha('n205-11')).toBe(2)
  })

  it('sem área conhecida (vazio, 0 ou 9) usa a cor neutra', () => {
    expect(areaDaLinha('')).toBeNull()
    expect(areaDaLinha(undefined)).toBeNull()
    expect(areaDaLinha('917H-10')).toBeNull()
    expect(coresDaLinha('917H-10')).toEqual({
      area: null,
      fundo: 'var(--cor-area-0)',
      texto: 'var(--cor-area-0-texto)',
      nomeArea: null,
    })
  })

  it('devolve fundo e texto da área para linhas da zona Oeste (laranja)', () => {
    expect(coresDaLinha('875A-10')).toEqual({
      area: 8,
      fundo: 'var(--cor-area-8)',
      texto: 'var(--cor-area-8-texto)',
      nomeArea: 'Oeste',
    })
  })
})
