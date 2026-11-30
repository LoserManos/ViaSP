import { useRef } from 'react'

const LIMIAR_PX = 6

/**
 * Permite rolar um contêiner arrastando com o mouse, como já acontece com o
 * dedo na tela de toque do totem (o toque usa a rolagem nativa do navegador).
 * Depois de um arraste, o clique de soltar é ignorado para não acionar nada.
 *
 * @returns {object} Props para espalhar no elemento rolável.
 */
export function useArrastarParaRolar() {
  const arraste = useRef(null)
  const ignorarClique = useRef(false)

  const onPointerDown = (evento) => {
    if (evento.pointerType !== 'mouse' || evento.button !== 0) return
    arraste.current = {
      id: evento.pointerId,
      y: evento.clientY,
      scrollInicial: evento.currentTarget.scrollTop,
      ativo: false,
    }
  }

  const onPointerMove = (evento) => {
    const estado = arraste.current
    if (!estado || estado.id !== evento.pointerId) return
    const dy = evento.clientY - estado.y
    if (!estado.ativo) {
      if (Math.abs(dy) < LIMIAR_PX) return
      estado.ativo = true
      ignorarClique.current = true
      evento.currentTarget.setPointerCapture?.(evento.pointerId)
    }
    evento.currentTarget.scrollTop = estado.scrollInicial - dy
  }

  const onPointerUp = (evento) => {
    const estado = arraste.current
    arraste.current = null
    if (estado?.ativo) {
      evento.currentTarget.releasePointerCapture?.(evento.pointerId)
    }
  }

  const onClickCapture = (evento) => {
    if (ignorarClique.current) {
      ignorarClique.current = false
      evento.stopPropagation()
      evento.preventDefault()
    }
  }

  return {
    onPointerDown,
    onPointerMove,
    onPointerUp,
    onPointerCancel: onPointerUp,
    onClickCapture,
  }
}
