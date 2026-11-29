const CAMPOS_EDITAVEIS = 'input, textarea, [contenteditable="true"]'
const TECLAS_ZOOM = new Set(['+', '-', '=', '0'])

function ehCampoEditavel(alvo) {
  return Boolean(alvo?.closest?.(CAMPOS_EDITAVEIS))
}

/**
 * Trava a interface para o totem público (ISS-22.2): sem menu de contexto,
 * arrastar, seleção de texto fora dos campos, zoom por teclado/roda ou pinça.
 * Complementa as flags do Chromium em modo quiosque (infra/totem).
 *
 * @param {Document} [doc=document]
 * @returns {() => void} Função que desfaz a trava.
 */
export function ativarModoQuiosque(doc = document) {
  const cancelar = (evento) => evento.preventDefault()

  const tratadores = {
    contextmenu: cancelar,
    dragstart: cancelar,
    gesturestart: cancelar,
    selectstart: (evento) => {
      if (!ehCampoEditavel(evento.target)) evento.preventDefault()
    },
    wheel: (evento) => {
      if (evento.ctrlKey) evento.preventDefault()
    },
    keydown: (evento) => {
      if ((evento.ctrlKey || evento.metaKey) && TECLAS_ZOOM.has(evento.key)) {
        evento.preventDefault()
      }
    },
  }

  for (const [evento, tratador] of Object.entries(tratadores)) {
    doc.addEventListener(evento, tratador, { passive: false })
  }
  doc.documentElement.classList.add('viasp-quiosque')

  return () => {
    for (const [evento, tratador] of Object.entries(tratadores)) {
      doc.removeEventListener(evento, tratador)
    }
    doc.documentElement.classList.remove('viasp-quiosque')
  }
}
