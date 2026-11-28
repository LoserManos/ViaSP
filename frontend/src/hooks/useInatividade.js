import { useCallback, useEffect, useRef, useState } from 'react'

const EVENTOS_INTERACAO = ['pointerdown', 'keydown', 'touchstart', 'wheel']
const INTERVALO_VERIFICACAO_MS = 250

/**
 * Detecta inatividade do passageiro no totem (US04 / ISS-21.1).
 *
 * Qualquer toque, tecla ou rolagem reinicia a contagem. Nos últimos
 * `avisoMs` antes de expirar, `emAviso` fica verdadeiro e
 * `segundosRestantes` informa a contagem regressiva. Ao expirar, chama
 * `aoExpirar` e recomeça a contagem.
 *
 * @param {object} opcoes
 * @param {number} [opcoes.tempoMs=60000] - Tempo total sem interação até expirar.
 * @param {number} [opcoes.avisoMs=10000] - Antecedência do aviso de retorno.
 * @param {boolean} [opcoes.ativo=true] - Desligado, não conta nem avisa.
 * @param {() => void} opcoes.aoExpirar
 * @returns {{ emAviso: boolean, segundosRestantes: number | null, reiniciar: () => void }}
 */
export function useInatividade({
  tempoMs = 60000,
  avisoMs = 10000,
  ativo = true,
  aoExpirar,
}) {
  const ultimaInteracaoRef = useRef(0)
  const aoExpirarRef = useRef(aoExpirar)
  const [segundosRestantes, setSegundosRestantes] = useState(null)

  useEffect(() => {
    aoExpirarRef.current = aoExpirar
  }, [aoExpirar])

  const reiniciar = useCallback(() => {
    ultimaInteracaoRef.current = Date.now()
    setSegundosRestantes(null)
  }, [])

  useEffect(() => {
    if (!ativo) return undefined

    ultimaInteracaoRef.current = Date.now()
    EVENTOS_INTERACAO.forEach((evento) =>
      window.addEventListener(evento, reiniciar, { passive: true })
    )

    const intervaloId = setInterval(() => {
      const restanteMs = tempoMs - (Date.now() - ultimaInteracaoRef.current)

      if (restanteMs <= 0) {
        reiniciar()
        aoExpirarRef.current?.()
      } else if (restanteMs <= avisoMs) {
        setSegundosRestantes(Math.ceil(restanteMs / 1000))
      } else {
        setSegundosRestantes(null)
      }
    }, INTERVALO_VERIFICACAO_MS)

    return () => {
      clearInterval(intervaloId)
      EVENTOS_INTERACAO.forEach((evento) =>
        window.removeEventListener(evento, reiniciar)
      )
      setSegundosRestantes(null)
    }
  }, [ativo, tempoMs, avisoMs, reiniciar])

  return {
    emAviso: segundosRestantes !== null,
    segundosRestantes,
    reiniciar,
  }
}

export default useInatividade
