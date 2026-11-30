import { render, screen, fireEvent, waitFor, act } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { TelaInicio } from '../src/telas/TelaInicio'
import { listarLinhas, obterTotem, obterPrevisoes } from '../src/servicos/api'
import {
  CATALOGO_ERROS,
  CODIGOS_ERRO,
  criarErroCatalogo,
} from '../src/servicos/erro'

vi.mock('../src/servicos/api', () => ({
  obterTotem: vi.fn(),
  listarLinhas: vi.fn(),
  obterPrevisoes: vi.fn(),
  formatarPrevisao: vi.fn((horarioPrevisto, horarioReferencia) => {
    if (!horarioPrevisto) {
      return {
        minutos: Infinity,
        tempo: 'Sem previsão',
        status: 'Sem previsão',
        ehDestaque: false,
      }
    }
    const [hP, mP] = horarioPrevisto.split(':').map(Number)
    const [hR, mR] = (horarioReferencia || '19:45').split(':').map(Number)
    const minutos = hP * 60 + mP - (hR * 60 + mR)
    return {
      minutos,
      tempo: minutos === 0 ? 'Chegando' : `${minutos} min`,
      status: minutos <= 3 ? 'Chegando' : 'No horário',
      ehDestaque: minutos <= 3,
    }
  }),
}))

describe('TelaInicial alinhada ao protótipo Figma', () => {
  const linhasExemplo = [
    {
      codigo: 1001,
      numero: '8012-10',
      sentido: 1,
      origem: 'Cidade Universitária',
      destino: 'Aeroporto Congonhas',
      corBadge: 'vermelha',
    },
    {
      codigo: 1002,
      numero: '875A-10',
      sentido: 1,
      origem: 'Aeroporto',
      destino: 'Perdizes',
      corBadge: 'azul',
    },
  ]

  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(obterTotem).mockResolvedValue({
      identificador: 'totem-teste',
      parada: {
        codigo: 260015038,
        nome: 'Av. Paulista, 1578',
        endereco: 'Parada MASP — Sentido Consolação',
      },
    })
    vi.mocked(listarLinhas).mockResolvedValue(linhasExemplo)
    vi.mocked(obterPrevisoes).mockImplementation((codigo) => {
      if (codigo === 1001) {
        return Promise.resolve({
          horario_referencia: '19:45',
          estado: 'sucesso',
          previsoes: [
            { horario_previsto: '19:48', veiculo: { prefixo: '12845' } },
          ],
        })
      }
      if (codigo === 1002) {
        return Promise.resolve({
          horario_referencia: '19:45',
          estado: 'sucesso',
          previsoes: [
            { horario_previsto: '19:53', veiculo: { prefixo: '21004' } },
          ],
        })
      }
      return Promise.resolve({
        horario_referencia: '19:45',
        estado: 'sem_previsao',
        previsoes: [],
      })
    })
  })

  it('renderiza os elementos principais da identidade visual do Figma', async () => {
    render(<TelaInicio aoSelecionarLinha={() => {}} />)

    // Hero
    expect(screen.getByText('Olá! Aonde vamos?')).toBeInTheDocument()

    // Campo de busca e botão de voz
    expect(
      screen.getByPlaceholderText('Qual linha você procura?')
    ).toBeInTheDocument()
    expect(screen.getByText('Falar destino')).toBeInTheDocument()

    // Banner de mapa
    expect(screen.getByText('Ver mapa')).toBeInTheDocument()

    // Cartão unificado do ponto
    expect(await screen.findByText('VOCÊ ESTÁ EM')).toBeInTheDocument()
    expect(screen.getByText('Av. Paulista, 1578')).toBeInTheDocument()
    // O endereço completo do ponto fica no rodapé (App), não no cartão
    expect(
      screen.queryByText('Parada MASP — Sentido Consolação')
    ).not.toBeInTheDocument()
    expect(screen.getByText(/Atualizado em\s*:/i)).toBeInTheDocument()

    // Tabela com colunas
    expect(screen.getByText('LINHAS POR CHEGADA')).toBeInTheDocument()
    expect(screen.getByText('TEMPO ESTIMADO')).toBeInTheDocument()
  })

  it('exibe as linhas com tempo estimado e navega ao selecionar', async () => {
    const mockSelecionar = vi.fn()
    render(<TelaInicio aoSelecionarLinha={mockSelecionar} />)

    expect(await screen.findByText('8012-10')).toBeInTheDocument()
    expect(screen.getByText('Aeroporto Congonhas')).toBeInTheDocument()
    expect(screen.getByText('875A-10')).toBeInTheDocument()
    expect(screen.getByText('Perdizes')).toBeInTheDocument()

    // Clica na linha 8012-10
    const btnLinha = screen.getByRole('button', {
      name: /Ver detalhes da linha 8012-10/i,
    })
    fireEvent.click(btnLinha)

    expect(mockSelecionar).toHaveBeenCalledWith(linhasExemplo[0])
  })

  it('calcula e exibe previsões dinâmicas em vez de valores fixos', async () => {
    render(<TelaInicio aoSelecionarLinha={() => {}} />)

    // Linha 8012-10 (prevista para 19:48 com ref 19:45 -> 3 min)
    expect(await screen.findByText('3 min')).toBeInTheDocument()
    expect(screen.getByText('Chegando')).toBeInTheDocument()

    // Linha 875A-10 (prevista para 19:53 com ref 19:45 -> 8 min)
    expect(screen.getByText('8 min')).toBeInTheDocument()
    expect(screen.getByText('No horário')).toBeInTheDocument()
  })

  it('dispara callback ao clicar no banner Ver mapa', () => {
    const mockAbrirMapa = vi.fn()
    render(
      <TelaInicio aoSelecionarLinha={() => {}} aoAbrirMapa={mockAbrirMapa} />
    )

    const bannerMapa = screen.getByRole('button', {
      name: /Ver mapa dos arredores do ponto e localização/i,
    })
    fireEvent.click(bannerMapa)

    expect(mockAbrirMapa).toHaveBeenCalledTimes(1)
  })

  it('exibe mensagem acessível ao clicar no botão Falar destino sem API nativa de voz', () => {
    render(<TelaInicio aoSelecionarLinha={() => {}} />)

    const btnVoz = screen.getByRole('button', {
      name: /Falar destino para busca por voz/i,
    })
    fireEvent.click(btnVoz)

    expect(
      screen.getByText(/Busca por voz não suportada neste dispositivo/i)
    ).toBeInTheDocument()
  })

  it('sem busca, avisa que não há ônibus a caminho do ponto agora quando lista for vazia', async () => {
    vi.mocked(listarLinhas).mockResolvedValue([])
    render(<TelaInicio aoSelecionarLinha={() => {}} />)

    expect(
      await screen.findByText('Nenhum ônibus a caminho deste ponto agora')
    ).toBeInTheDocument()
    expect(
      screen.queryByText('Nenhuma linha encontrada')
    ).not.toBeInTheDocument()
  })

  it('com busca, diz que nenhuma linha foi encontrada e oferece limpar', async () => {
    vi.mocked(listarLinhas).mockResolvedValue([])
    render(<TelaInicio aoSelecionarLinha={() => {}} />)

    fireEvent.change(screen.getByLabelText(/buscar linha/i), {
      target: { value: '9999' },
    })

    expect(
      await screen.findByText('Nenhuma linha encontrada')
    ).toBeInTheDocument()
    expect(screen.getByText('Limpar busca')).toBeInTheDocument()
  })

  it('atualiza periodicamente as previsões e o horário de atualização via polling (ISS-18.2)', async () => {
    vi.useFakeTimers()
    vi.mocked(obterPrevisoes).mockImplementation((codigo) => {
      if (codigo === 1001) {
        return Promise.resolve({
          horario_referencia: '19:45',
          estado: 'sucesso',
          previsoes: [
            { horario_previsto: '19:48', veiculo: { prefixo: '12845' } },
          ],
        })
      }
      return Promise.resolve({
        horario_referencia: '19:45',
        estado: 'sem_previsao',
        previsoes: [],
      })
    })

    render(
      <TelaInicio aoSelecionarLinha={() => {}} intervaloPollingMs={30000} />
    )

    await vi.advanceTimersByTimeAsync(50)
    await vi.advanceTimersByTimeAsync(50)
    await vi.advanceTimersByTimeAsync(50)
    expect(screen.getByText('Atualizado em : 19:45')).toBeInTheDocument()

    // Atualiza o mock para o próximo ciclo de polling
    vi.mocked(obterPrevisoes).mockImplementation((codigo) => {
      if (codigo === 1001) {
        return Promise.resolve({
          horario_referencia: '19:46',
          estado: 'sucesso',
          previsoes: [
            { horario_previsto: '19:47', veiculo: { prefixo: '12845' } },
          ],
        })
      }
      return Promise.resolve({
        horario_referencia: '19:46',
        estado: 'sem_previsao',
        previsoes: [],
      })
    })

    // Dispara o ciclo de polling aos 30s
    await vi.advanceTimersByTimeAsync(30000)
    await vi.advanceTimersByTimeAsync(50)
    await vi.advanceTimersByTimeAsync(50)

    expect(screen.getByText('Atualizado em : 19:46')).toBeInTheDocument()
    vi.useRealTimers()
  })

  it('cancela o polling na tela inicial ao desmontar o componente', async () => {
    vi.useFakeTimers()
    const { unmount } = render(
      <TelaInicio aoSelecionarLinha={() => {}} intervaloPollingMs={30000} />
    )

    await vi.advanceTimersByTimeAsync(50)
    const chamadasIniciais = vi.mocked(obterPrevisoes).mock.calls.length

    unmount()

    // Avança 60s após o unmount
    await vi.advanceTimersByTimeAsync(60000)

    // Nenhuma chamada adicional deve ter ocorrido
    expect(vi.mocked(obterPrevisoes).mock.calls.length).toBe(chamadasIniciais)
    vi.useRealTimers()
  })

  it('abre e fecha o teclado virtual através do botão de alternância e foco no input (ISS-16.1)', async () => {
    render(<TelaInicio aoSelecionarLinha={() => {}} />)

    // Inicialmente o teclado virtual está fechado
    expect(
      screen.queryByRole('region', { name: /teclado virtual do totem/i })
    ).not.toBeInTheDocument()

    // Clica no botão de alternar teclado
    const btnTeclado = screen.getByRole('button', {
      name: /abrir teclado virtual/i,
    })
    fireEvent.click(btnTeclado)

    expect(
      screen.getByRole('region', { name: /teclado virtual do totem/i })
    ).toBeInTheDocument()

    // Clica novamente para fechar
    fireEvent.click(
      screen.getByRole('button', { name: /ocultar teclado virtual/i })
    )
    expect(
      screen.queryByRole('region', { name: /teclado virtual do totem/i })
    ).not.toBeInTheDocument()

    // Foca no input de busca para reabrir
    const campoBusca = screen.getByLabelText(/buscar linha/i)
    fireEvent.focus(campoBusca)
    expect(
      screen.getByRole('region', { name: /teclado virtual do totem/i })
    ).toBeInTheDocument()

    // Fecha usando o botão 'Ocultar' de dentro do próprio teclado
    fireEvent.click(screen.getByRole('button', { name: /^ocultar teclado$/i }))
    expect(
      screen.queryByRole('region', { name: /teclado virtual do totem/i })
    ).not.toBeInTheDocument()
  })

  it('permite digitar, apagar e limpar busca via teclado virtual (ISS-16.1 / ISS-16.3)', async () => {
    render(<TelaInicio aoSelecionarLinha={() => {}} />)

    const campoBusca = screen.getByLabelText(/buscar linha/i)
    fireEvent.focus(campoBusca)

    // Digita '8', '0', '1', '2'
    fireEvent.click(screen.getByRole('button', { name: 'Tecla 8' }))
    fireEvent.click(screen.getByRole('button', { name: 'Tecla 0' }))
    fireEvent.click(screen.getByRole('button', { name: 'Tecla 1' }))
    fireEvent.click(screen.getByRole('button', { name: 'Tecla 2' }))

    expect(campoBusca.value).toBe('8012')

    // Apaga o último dígito ('2')
    fireEvent.click(screen.getByRole('button', { name: /apagar caractere/i }))
    expect(campoBusca.value).toBe('801')

    // Limpa toda a busca
    fireEvent.click(screen.getByRole('button', { name: /limpar busca/i }))
    expect(campoBusca.value).toBe('')
  })

  it('fecha o teclado virtual e navega ao selecionar uma linha (ISS-16.3)', async () => {
    const mockSelecionar = vi.fn()
    render(<TelaInicio aoSelecionarLinha={mockSelecionar} />)

    // Abre o teclado virtual
    fireEvent.focus(screen.getByLabelText(/buscar linha/i))
    expect(
      screen.getByRole('region', { name: /teclado virtual do totem/i })
    ).toBeInTheDocument()

    // Seleciona a linha dos resultados
    const btnLinha = await screen.findByRole('button', {
      name: /Ver detalhes da linha 8012-10/i,
    })
    fireEvent.click(btnLinha)

    expect(mockSelecionar).toHaveBeenCalledWith(linhasExemplo[0])
    // O teclado foi automaticamente recolhido para a próxima tela
    expect(
      screen.queryByRole('region', { name: /teclado virtual do totem/i })
    ).not.toBeInTheDocument()
  })

  it.each([
    CODIGOS_ERRO.BACKEND_INDISPONIVEL,
    CODIGOS_ERRO.SPTRANS_INDISPONIVEL,
    CODIGOS_ERRO.ERRO_AUTENTICACAO,
    CODIGOS_ERRO.TEMPO_ESGOTADO,
  ])(
    'exibe AvisoErro para %s e some ao tentar novamente com sucesso (ISS-20.3)',
    async (codigo) => {
      vi.mocked(listarLinhas)
        .mockRejectedValueOnce(criarErroCatalogo(codigo))
        .mockResolvedValueOnce(linhasExemplo)

      render(<TelaInicio aoSelecionarLinha={() => {}} />)

      const { titulo, mensagem } = CATALOGO_ERROS[codigo]
      expect(await screen.findByText(titulo)).toBeInTheDocument()
      expect(screen.getByText(mensagem)).toBeInTheDocument()

      fireEvent.click(screen.getByRole('button', { name: /tentar novamente/i }))

      expect(await screen.findByText('8012-10')).toBeInTheDocument()
      expect(screen.queryByText(titulo)).not.toBeInTheDocument()
    }
  )

  it('mantém as linhas anteriores marcadas como desatualizadas se o polling falhar (ISS-20.3)', async () => {
    vi.useFakeTimers()
    try {
      vi.mocked(listarLinhas)
        .mockResolvedValueOnce(linhasExemplo)
        .mockRejectedValueOnce(
          criarErroCatalogo(CODIGOS_ERRO.SPTRANS_INDISPONIVEL)
        )
        .mockResolvedValueOnce(linhasExemplo)

      render(
        <TelaInicio aoSelecionarLinha={() => {}} intervaloPollingMs={30000} />
      )

      await act(async () => {
        await vi.advanceTimersByTimeAsync(50)
        await vi.advanceTimersByTimeAsync(50)
      })
      expect(screen.getByText('8012-10')).toBeInTheDocument()

      await act(async () => {
        await vi.advanceTimersByTimeAsync(30000)
      })

      const { titulo } = CATALOGO_ERROS[CODIGOS_ERRO.SPTRANS_INDISPONIVEL]
      expect(screen.getByText('8012-10')).toBeInTheDocument()
      expect(screen.getByText(/Desatualizado/i)).toBeInTheDocument()
      expect(screen.getByText(titulo)).toBeInTheDocument()

      await act(async () => {
        fireEvent.click(
          screen.getByRole('button', { name: /tentar novamente/i })
        )
        await vi.advanceTimersByTimeAsync(50)
      })

      expect(screen.queryByText(titulo)).not.toBeInTheDocument()
    } finally {
      vi.useRealTimers()
    }
  })

  it('exibe "Sem previsão" sem alerta de erro quando não há previsão (ISS-20.3)', async () => {
    vi.mocked(obterPrevisoes).mockResolvedValue({
      horario_referencia: '19:45',
      estado: 'sem_previsao',
      previsoes: [],
    })

    render(<TelaInicio aoSelecionarLinha={() => {}} />)

    expect(await screen.findByText('8012-10')).toBeInTheDocument()
    await waitFor(() => {
      expect(screen.getAllByText('Sem previsão').length).toBeGreaterThan(0)
    })
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})

describe('TelaInicio: lista completa, busca por voz e limpeza (ISS-30.2)', () => {
  const muitasLinhas = Array.from({ length: 7 }, (_, i) => ({
    codigo: 2000 + i,
    numero: `70${i}0-10`,
    sentido: 1,
    origem: 'Origem',
    destino: `Destino ${i}`,
  }))

  class ReconhecimentoFalso {
    static ultima = null
    constructor() {
      ReconhecimentoFalso.ultima = this
    }
    start() {
      this.onstart?.()
    }
  }

  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(obterTotem).mockResolvedValue({
      identificador: 'totem-teste',
      parada: { codigo: 1, nome: 'Av. Paulista, 1578', endereco: '' },
    })
    vi.mocked(listarLinhas).mockResolvedValue(muitasLinhas)
    vi.mocked(obterPrevisoes).mockResolvedValue({
      horario_referencia: '19:45',
      estado: 'sem_previsao',
      previsoes: [],
    })
  })

  afterEach(() => {
    delete window.SpeechRecognition
    ReconhecimentoFalso.ultima = null
  })

  it('US01: mostra sempre só 6 linhas e avisa que dá para arrastar', async () => {
    render(<TelaInicio aoSelecionarLinha={() => {}} />)

    expect(await screen.findByText('7000-10')).toBeInTheDocument()
    expect(screen.getByText('7050-10')).toBeInTheDocument()
    expect(screen.queryByText('7060-10')).not.toBeInTheDocument()
    expect(screen.getAllByRole('listitem')).toHaveLength(6)
    expect(
      screen.getByText(/arraste para ver a outra linha/i)
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: /ver todas as/i })
    ).not.toBeInTheDocument()
  })

  it('US01: rolar para baixo gira a lista e continua mostrando 6 linhas', async () => {
    const aoAlterarInteracao = vi.fn()
    render(
      <TelaInicio
        aoSelecionarLinha={() => {}}
        aoAlterarInteracao={aoAlterarInteracao}
      />
    )
    await screen.findByText('7000-10')

    fireEvent.wheel(
      screen.getByRole('list', { name: /linhas deste ponto/i }),
      { deltaY: 120 }
    )

    await waitFor(() => {
      expect(screen.queryByText('7000-10')).not.toBeInTheDocument()
    })
    expect(screen.getByText('7060-10')).toBeInTheDocument()
    expect(screen.getAllByRole('listitem')).toHaveLength(6)
    // Lista girada conta como interação, para a inatividade voltar ao início
    expect(aoAlterarInteracao).toHaveBeenLastCalledWith(true)
  })

  it('US01: parada por um tempo, a lista girada volta sozinha para a primeira linha', async () => {
    render(
      <TelaInicio aoSelecionarLinha={() => {}} voltarListaAoInicioMs={50} />
    )
    await screen.findByText('7000-10')

    fireEvent.wheel(
      screen.getByRole('list', { name: /linhas deste ponto/i }),
      { deltaY: 120 }
    )
    await waitFor(() => {
      expect(screen.queryByText('7000-10')).not.toBeInTheDocument()
    })

    expect(await screen.findByText('7000-10')).toBeInTheDocument()
    expect(screen.queryByText('7060-10')).not.toBeInTheDocument()
  })

  it('US01: a lista é cíclica: subir a partir da primeira mostra a última', async () => {
    render(<TelaInicio aoSelecionarLinha={() => {}} />)
    await screen.findByText('7000-10')

    fireEvent.keyDown(
      screen.getByRole('list', { name: /linhas deste ponto/i }),
      { key: 'ArrowUp' }
    )

    await waitFor(() => {
      expect(screen.queryByText('7050-10')).not.toBeInTheDocument()
    })
    expect(screen.getByText('7060-10')).toBeInTheDocument()
    expect(screen.getByText('7000-10')).toBeInTheDocument()
    expect(screen.getAllByRole('listitem')).toHaveLength(6)
  })

  it('US02: "Limpar busca" apaga o termo quando nenhuma linha é encontrada', async () => {
    vi.mocked(listarLinhas).mockResolvedValue([])
    render(<TelaInicio aoSelecionarLinha={() => {}} />)

    const campo = screen.getByLabelText(/buscar linha/i)
    fireEvent.change(campo, { target: { value: '9999' } })
    fireEvent.click(
      await screen.findByRole('button', { name: /limpar busca/i })
    )

    expect(campo).toHaveValue('')
  })

  it('US02: a busca por voz preenche o campo com o que foi falado', async () => {
    window.SpeechRecognition = ReconhecimentoFalso
    render(<TelaInicio aoSelecionarLinha={() => {}} />)

    fireEvent.click(
      screen.getByRole('button', { name: /falar destino para busca por voz/i })
    )
    expect(screen.getByText(/ouvindo\.\.\. fale/i)).toBeInTheDocument()

    act(() => {
      ReconhecimentoFalso.ultima.onresult({
        results: [[{ transcript: '7020' }]],
      })
      ReconhecimentoFalso.ultima.onend()
    })

    expect(screen.getByLabelText(/buscar linha/i)).toHaveValue('7020')
    expect(screen.getByText('Buscando por: "7020"')).toBeInTheDocument()
  })

  it('US08: avisa com calma quando a voz não é reconhecida', () => {
    window.SpeechRecognition = ReconhecimentoFalso
    render(<TelaInicio aoSelecionarLinha={() => {}} />)

    fireEvent.click(
      screen.getByRole('button', { name: /falar destino para busca por voz/i })
    )
    act(() => {
      ReconhecimentoFalso.ultima.onerror()
    })

    expect(
      screen.getByText(/não foi possível identificar a voz/i)
    ).toBeInTheDocument()
  })

  it('US08: avisa quando o microfone não pode ser acessado', () => {
    window.SpeechRecognition = class {
      start() {
        throw new Error('NotAllowedError')
      }
    }
    render(<TelaInicio aoSelecionarLinha={() => {}} />)

    fireEvent.click(
      screen.getByRole('button', { name: /falar destino para busca por voz/i })
    )

    expect(
      screen.getByText(/não foi possível acessar o microfone/i)
    ).toBeInTheDocument()
  })

  it('não inventa a localização quando a parada vem sem endereço ou o totem não carrega (ISS-23.3)', async () => {
    vi.mocked(obterTotem).mockResolvedValue({
      identificador: 'totem-teste',
      parada: { codigo: 440016921, nome: 'Parada 440016921', endereco: '' },
    })
    const { unmount } = render(<TelaInicio aoSelecionarLinha={() => {}} />)

    expect(await screen.findByText('Parada 440016921')).toBeInTheDocument()
    expect(screen.queryByText(/parada masp/i)).not.toBeInTheDocument()
    unmount()

    vi.mocked(obterTotem).mockRejectedValue(new TypeError('Failed to fetch'))
    render(<TelaInicio aoSelecionarLinha={() => {}} />)

    expect(await screen.findByText('Ponto de ônibus')).toBeInTheDocument()
    expect(screen.queryByText(/av\. paulista, 1578/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/parada masp/i)).not.toBeInTheDocument()
  })

  it('o banner do mapa também abre pelo teclado', () => {
    const aoAbrirMapa = vi.fn()
    render(
      <TelaInicio aoSelecionarLinha={() => {}} aoAbrirMapa={aoAbrirMapa} />
    )

    fireEvent.keyDown(
      screen.getByRole('button', { name: /ver mapa dos arredores/i }),
      { key: 'Enter' }
    )

    expect(aoAbrirMapa).toHaveBeenCalledTimes(1)
  })
})
