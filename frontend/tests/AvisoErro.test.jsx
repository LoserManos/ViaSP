import { render, screen, fireEvent } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import { AvisoErro } from '../src/componentes/feedback/AvisoErro'
import {
  CATALOGO_ERROS,
  CODIGOS_ERRO,
  criarErroCatalogo,
} from '../src/servicos/erro'

describe('Componente: AvisoErro (US08 / ISS-20.2)', () => {
  it.each([
    CODIGOS_ERRO.BACKEND_INDISPONIVEL,
    CODIGOS_ERRO.SPTRANS_INDISPONIVEL,
    CODIGOS_ERRO.ERRO_AUTENTICACAO,
    CODIGOS_ERRO.TEMPO_ESGOTADO,
    CODIGOS_ERRO.SEM_PREVISAO,
  ])('exibe título e mensagem do catálogo para o código %s', (codigo) => {
    const entrada = CATALOGO_ERROS[codigo]
    render(<AvisoErro codigo={codigo} aoTentarNovamente={vi.fn()} />)

    expect(screen.getByText(entrada.titulo)).toBeInTheDocument()
    expect(screen.getByText(entrada.mensagem)).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: /tentar novamente/i })
    ).toBeInTheDocument()
  })

  it('refaz a chamada quando o usuário toca em "Tentar novamente"', () => {
    const aoTentarNovamente = vi.fn()
    const erro = criarErroCatalogo(CODIGOS_ERRO.SPTRANS_INDISPONIVEL)

    render(<AvisoErro erro={erro} aoTentarNovamente={aoTentarNovamente} />)

    const alerta = screen.getByRole('alert')
    expect(alerta).toHaveAttribute(
      'data-codigo-erro',
      CODIGOS_ERRO.SPTRANS_INDISPONIVEL
    )

    fireEvent.click(screen.getByRole('button', { name: /tentar novamente/i }))
    expect(aoTentarNovamente).toHaveBeenCalledTimes(1)
  })

  it('oculta o botão quando o erro não permite nova tentativa', () => {
    const erro = criarErroCatalogo(CODIGOS_ERRO.REQUISICAO_INVALIDA)
    render(<AvisoErro erro={erro} aoTentarNovamente={vi.fn()} />)

    expect(
      screen.queryByRole('button', { name: /tentar novamente/i })
    ).not.toBeInTheDocument()
  })

  it('informa quando há dados anteriores exibidos como desatualizados', () => {
    render(
      <AvisoErro
        codigo={CODIGOS_ERRO.BACKEND_INDISPONIVEL}
        dadosDesatualizados
        aoTentarNovamente={vi.fn()}
      />
    )

    expect(
      screen.getByText(/últimas informações válidas \(desatualizadas\)/i)
    ).toBeInTheDocument()
  })

  it('desabilita o botão enquanto uma nova tentativa está em andamento', () => {
    const aoTentarNovamente = vi.fn()
    render(
      <AvisoErro
        codigo={CODIGOS_ERRO.TEMPO_ESGOTADO}
        tentando
        aoTentarNovamente={aoTentarNovamente}
      />
    )

    const botao = screen.getByRole('button', { name: /tentar novamente/i })
    expect(botao).toBeDisabled()
    expect(botao).toHaveTextContent('Tentando...')

    fireEvent.click(botao)
    expect(aoTentarNovamente).not.toHaveBeenCalled()
  })
})
