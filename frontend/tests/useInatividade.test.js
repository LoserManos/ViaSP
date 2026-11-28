import { renderHook, act } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { useInatividade } from '../src/hooks/useInatividade'

describe('Hook: useInatividade (US04 / ISS-21.1)', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  const renderizar = (props = {}) => {
    const aoExpirar = vi.fn()
    const hook = renderHook((p) => useInatividade(p), {
      initialProps: { tempoMs: 60000, avisoMs: 10000, aoExpirar, ...props },
    })
    return { ...hook, aoExpirar }
  }

  it('não avisa nem expira antes do período de aviso', () => {
    const { result, aoExpirar } = renderizar()

    act(() => {
      vi.advanceTimersByTime(49000)
    })

    expect(result.current.emAviso).toBe(false)
    expect(result.current.segundosRestantes).toBeNull()
    expect(aoExpirar).not.toHaveBeenCalled()
  })

  it('entra em aviso nos últimos segundos com contagem regressiva', () => {
    const { result } = renderizar()

    act(() => {
      vi.advanceTimersByTime(50500)
    })
    expect(result.current.emAviso).toBe(true)
    expect(result.current.segundosRestantes).toBe(10)

    act(() => {
      vi.advanceTimersByTime(5000)
    })
    expect(result.current.segundosRestantes).toBe(5)
  })

  it('chama aoExpirar após o tempo configurado e recomeça a contagem', () => {
    const { result, aoExpirar } = renderizar()

    act(() => {
      vi.advanceTimersByTime(60250)
    })
    expect(aoExpirar).toHaveBeenCalledTimes(1)
    expect(result.current.emAviso).toBe(false)

    act(() => {
      vi.advanceTimersByTime(30000)
    })
    expect(aoExpirar).toHaveBeenCalledTimes(1)
  })

  it.each(['pointerdown', 'keydown', 'touchstart', 'wheel'])(
    'reinicia a contagem com o evento %s',
    (evento) => {
      const { result, aoExpirar } = renderizar()

      act(() => {
        vi.advanceTimersByTime(55000)
      })
      expect(result.current.emAviso).toBe(true)

      act(() => {
        window.dispatchEvent(new Event(evento))
      })
      expect(result.current.emAviso).toBe(false)

      act(() => {
        vi.advanceTimersByTime(55000)
      })
      expect(aoExpirar).not.toHaveBeenCalled()
    }
  )

  it('não conta enquanto está inativo e recomeça do zero ao ser ativado', () => {
    const { result, aoExpirar, rerender } = renderizar({ ativo: false })

    act(() => {
      vi.advanceTimersByTime(120000)
    })
    expect(aoExpirar).not.toHaveBeenCalled()
    expect(result.current.emAviso).toBe(false)

    rerender({ tempoMs: 60000, avisoMs: 10000, aoExpirar, ativo: true })
    act(() => {
      vi.advanceTimersByTime(49000)
    })
    expect(result.current.emAviso).toBe(false)
    expect(aoExpirar).not.toHaveBeenCalled()
  })

  it('reiniciar() cancela o aviso', () => {
    const { result } = renderizar()

    act(() => {
      vi.advanceTimersByTime(55000)
    })
    expect(result.current.emAviso).toBe(true)

    act(() => {
      result.current.reiniciar()
    })
    expect(result.current.emAviso).toBe(false)
  })
})
