/**
 * Cor de cada linha conforme a área operacional da SPTrans.
 *
 * A cidade é dividida em 8 áreas, e os ônibus de cada uma têm a cor da área
 * (manual de identidade visual da SPTrans). O primeiro dígito do número da
 * linha indica a área de origem: 875A-10 começa na área 8 (Oeste, laranja).
 * Linhas noturnas começam com N e o dígito seguinte é a área (N841-11).
 */
export const AREAS_SPTRANS = {
  1: { nome: 'Noroeste', cor: 'verde-claro' },
  2: { nome: 'Norte', cor: 'azul-escuro' },
  3: { nome: 'Nordeste', cor: 'amarelo' },
  4: { nome: 'Leste', cor: 'vermelho' },
  5: { nome: 'Sudeste', cor: 'verde-escuro' },
  6: { nome: 'Sul', cor: 'azul-claro' },
  7: { nome: 'Sudoeste', cor: 'vinho' },
  8: { nome: 'Oeste', cor: 'laranja' },
}

/**
 * Área operacional (1 a 8) de uma linha pelo número, ou null se não der para saber.
 * @param {string} [numero] - Ex.: "875A-10", "N841-11".
 * @returns {number | null}
 */
export function areaDaLinha(numero) {
  const correspondencia = String(numero ?? '')
    .trim()
    .toUpperCase()
    .match(/^N?(\d)/)
  const area = correspondencia ? Number(correspondencia[1]) : NaN
  return AREAS_SPTRANS[area] ? area : null
}

/**
 * Cores CSS (fundo e texto legível sobre ele) da linha, a partir dos tokens
 * --cor-area-N e --cor-area-N-texto. Sem área conhecida, usa um cinza neutro.
 *
 * @param {string} [numero]
 * @returns {{ area: number | null, fundo: string, texto: string, nomeArea: string | null }}
 */
export function coresDaLinha(numero) {
  const area = areaDaLinha(numero)
  const sufixo = area ?? 0
  return {
    area,
    fundo: `var(--cor-area-${sufixo})`,
    texto: `var(--cor-area-${sufixo}-texto)`,
    nomeArea: area ? AREAS_SPTRANS[area].nome : null,
  }
}
