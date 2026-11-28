import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import {
  obterTotem,
  listarLinhas,
  listarParadasDaLinha,
  obterPrevisoes,
  definirModoMock,
  definirTimeoutRequisicao,
  dadosEstaoDesatualizados,
  calcularTempoEsperaMinutos,
  formatarPrevisao,
} from '../src/servicos/api'
import {
  CATALOGO_ERROS,
  CODIGOS_ERRO,
  ErroViaSP,
  extrairErroDePrevisao,
  normalizarErro,
} from '../src/servicos/erro'

function respostaJson(status, corpo, headers = {}) {
  return Promise.resolve(
    new Response(JSON.stringify(corpo), {
      status,
      headers: { 'Content-Type': 'application/json', ...headers },
    })
  )
}

describe('Serviço de API e Mocks (ISS-14.3)', () => {
  beforeEach(() => {
    definirModoMock(true)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('obterTotem retorna dados da parada configurada no totem', async () => {
    const totem = await obterTotem()
    expect(totem).toHaveProperty('identificador')
    expect(totem.parada).toHaveProperty('codigo')
    expect(totem.parada.nome).toContain('MASP')
  })

  it('listarLinhas devolve todas as linhas disponíveis no ponto', async () => {
    const linhas = await listarLinhas()
    expect(Array.isArray(linhas)).toBe(true)
    expect(linhas.length).toBeGreaterThan(0)
    expect(linhas[0]).toHaveProperty('numero')
    expect(linhas[0]).toHaveProperty('sentido')
    expect(linhas[0]).toHaveProperty('destino')
  })

  it('listarLinhas filtra corretamente por número ou destino', async () => {
    const linhasFiltradas = await listarLinhas('8012')
    expect(linhasFiltradas).toHaveLength(1)
    expect(linhasFiltradas[0].numero).toBe('8012-10')

    const porDestino = await listarLinhas('Santana')
    expect(porDestino).toHaveLength(1)
    expect(porDestino[0].numero).toBe('175P-10')
  })

  it('listarParadasDaLinha retorna o itinerário com paradas ordenadas', async () => {
    const paradas = await listarParadasDaLinha(1001)
    expect(Array.isArray(paradas)).toBe(true)
    expect(paradas.length).toBeGreaterThanOrEqual(2)
    expect(paradas[0]).toHaveProperty('nome')
    expect(paradas[0]).toHaveProperty('latitude')
    expect(paradas[0]).toHaveProperty('longitude')
  })

  it('obterPrevisoes retorna a lista de ônibus a caminho com horário', async () => {
    const consulta = await obterPrevisoes(1001)
    expect(consulta).toHaveProperty('parada')
    expect(consulta).toHaveProperty('linha')
    expect(consulta.estado).toBe('sucesso')
    expect(Array.isArray(consulta.previsoes)).toBe(true)
    expect(consulta.previsoes[0]).toHaveProperty('horario_previsto')
    expect(consulta.previsoes[0].veiculo).toHaveProperty('prefixo')
  })
})

describe('Catálogo e Tratamento de Erros (US08 / ISS-13.2 / ISS-20.1)', () => {
  const TERMOS_TECNICOS_PROIBIDOS = [
    /\bbackend\b/i,
    /\bapi\b/i,
    /\btoken\b/i,
    /autentica/i,
    /\btimeout\b/i,
    /\bhttp\b/i,
    /\bservidor\b/i,
    /\bcache\b/i,
    /\b(408|422|500|501|502|503|504)\b/,
  ]

  beforeEach(() => {
    definirModoMock(false)
    definirTimeoutRequisicao(10000)
  })

  afterEach(() => {
    vi.restoreAllMocks()
    definirModoMock(true)
    definirTimeoutRequisicao(10000)
  })

  it('cobre todos os tipos obrigatórios de falha sem termos técnicos nas mensagens', () => {
    const codigosObrigatorios = [
      CODIGOS_ERRO.BACKEND_INDISPONIVEL,
      CODIGOS_ERRO.SPTRANS_INDISPONIVEL,
      CODIGOS_ERRO.ERRO_AUTENTICACAO,
      CODIGOS_ERRO.TEMPO_ESGOTADO,
      CODIGOS_ERRO.SEM_PREVISAO,
    ]

    for (const codigo of codigosObrigatorios) {
      expect(CATALOGO_ERROS[codigo]).toBeDefined()
    }

    for (const entrada of Object.values(CATALOGO_ERROS)) {
      const textoCompleto = `${entrada.titulo} ${entrada.mensagem}`
      expect(entrada.titulo.length).toBeGreaterThan(3)
      expect(entrada.mensagem.length).toBeGreaterThan(10)
      for (const regex of TERMOS_TECNICOS_PROIBIDOS) {
        expect(textoCompleto).not.toMatch(regex)
      }
    }
  })

  it('normaliza erro de conexão (backend fora do ar) para backend_indisponivel', () => {
    const erroRede = new TypeError('Failed to fetch')
    const normalizado = normalizarErro(erroRede)

    expect(normalizado).toBeInstanceOf(ErroViaSP)
    expect(normalizado.codigo).toBe(CODIGOS_ERRO.BACKEND_INDISPONIVEL)
    expect(normalizado.titulo).toBe('Sem conexão no momento')
    expect(normalizado.tentar_novamente).toBe(true)
  })

  it('normaliza erro de timeout (AbortError) para tempo_esgotado', () => {
    const erroAbort = new DOMException('Aborted', 'AbortError')
    const normalizado = normalizarErro(erroAbort)

    expect(normalizado).toBeInstanceOf(ErroViaSP)
    expect(normalizado.codigo).toBe(CODIGOS_ERRO.TEMPO_ESGOTADO)
    expect(normalizado.titulo).toBe('A consulta demorou demais')
    expect(normalizado.tentar_novamente).toBe(true)
  })

  it('traduz códigos do backend (SPTrans indisponível e autenticação) para mensagens simples do catálogo', () => {
    const erroSptrans = normalizarErro({
      status: 503,
      codigo: 'sptrans_indisponivel',
      mensagem: 'SPTrans indisponível no momento. Tente novamente.',
      tentar_novamente: true,
    })
    expect(erroSptrans.codigo).toBe(CODIGOS_ERRO.SPTRANS_INDISPONIVEL)
    expect(erroSptrans.mensagem).toBe(
      CATALOGO_ERROS[CODIGOS_ERRO.SPTRANS_INDISPONIVEL].mensagem
    )

    const erroAuth = normalizarErro({
      status: 502,
      codigo: 'erro_autenticacao',
      mensagem: 'Falha de autenticação com a SPTrans.',
      tentar_novamente: true,
    })
    expect(erroAuth.codigo).toBe(CODIGOS_ERRO.ERRO_AUTENTICACAO)
    expect(erroAuth.mensagem).not.toMatch(/autentica/i)
    expect(erroAuth.tentar_novamente).toBe(true)
  })

  it('propaga falha de conexão quando o backend está fora do ar (sem cair em mock silencioso)', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(
      new TypeError('Failed to fetch')
    )

    await expect(listarLinhas()).rejects.toMatchObject({
      codigo: CODIGOS_ERRO.BACKEND_INDISPONIVEL,
      tentar_novamente: true,
    })
  })

  it('propaga erros HTTP 503 (SPTrans) e 502 (autenticação) do backend normalizados', async () => {
    vi.spyOn(globalThis, 'fetch')
      .mockReturnValueOnce(
        respostaJson(503, {
          codigo: 'sptrans_indisponivel',
          mensagem: 'SPTrans indisponível no momento.',
          tentar_novamente: true,
        })
      )
      .mockReturnValueOnce(
        respostaJson(502, {
          codigo: 'erro_autenticacao',
          mensagem: 'Falha de autenticação com a SPTrans.',
          tentar_novamente: true,
        })
      )

    await expect(listarLinhas()).rejects.toMatchObject({
      codigo: CODIGOS_ERRO.SPTRANS_INDISPONIVEL,
      statusHttp: 503,
      tentar_novamente: true,
    })

    await expect(listarLinhas()).rejects.toMatchObject({
      codigo: CODIGOS_ERRO.ERRO_AUTENTICACAO,
      statusHttp: 502,
      tentar_novamente: true,
    })
  })

  it('aborta requisição lenta e retorna erro tempo_esgotado', async () => {
    definirTimeoutRequisicao(25)

    vi.spyOn(globalThis, 'fetch').mockImplementation(
      (_url, { signal }) =>
        new Promise((_resolve, reject) => {
          signal.addEventListener('abort', () => {
            reject(new DOMException('The operation was aborted.', 'AbortError'))
          })
        })
    )

    await expect(listarLinhas()).rejects.toMatchObject({
      codigo: CODIGOS_ERRO.TEMPO_ESGOTADO,
      tentar_novamente: true,
    })
  })

  it('lê o cabeçalho X-Dados-Desatualizados sem quebrar o formato de array', async () => {
    const linhasResposta = [
      { codigo: 1001, numero: '8012-10', sentido: 1, destino: 'Congonhas' },
    ]
    vi.spyOn(globalThis, 'fetch').mockReturnValueOnce(
      respostaJson(200, linhasResposta, { 'X-Dados-Desatualizados': 'true' })
    )

    const linhas = await listarLinhas()
    expect(Array.isArray(linhas)).toBe(true)
    expect(linhas).toHaveLength(1)
    expect(dadosEstaoDesatualizados(linhas)).toBe(true)
  })

  it('preserva código e mensagem específicos fora do catálogo (ex.: rotas de dev)', () => {
    const erro = normalizarErro({
      status: 404,
      codigo: 'parada_nao_encontrada',
      mensagem: 'Parada não encontrada no GTFS.',
      tentar_novamente: false,
    })
    expect(erro.codigo).toBe('parada_nao_encontrada')
    expect(erro.mensagem).toBe('Parada não encontrada no GTFS.')
    expect(erro.tentar_novamente).toBe(false)
  })

  it('extrai erro amigável de respostas HTTP 200 de /api/previsoes com estado "falha"', () => {
    const erroFalha = extrairErroDePrevisao({
      estado: 'falha',
      mensagem_erro:
        'O sistema de previsão está indisponível no momento. Tente novamente em instantes.',
      desatualizado: false,
      previsoes: [],
    })
    expect(erroFalha).toBeInstanceOf(ErroViaSP)
    expect(erroFalha.codigo).toBe(CODIGOS_ERRO.SPTRANS_INDISPONIVEL)

    const semErro = extrairErroDePrevisao({
      estado: 'sem_previsao',
      mensagem_erro: '',
      desatualizado: false,
      previsoes: [],
    })
    expect(semErro).toBeNull()
  })
})

describe('Cálculo Dinâmico de Previsão de Chegada (US01 / US06)', () => {
  it('calcula a diferença de tempo corretamente em minutos', () => {
    expect(calcularTempoEsperaMinutos('19:48', '19:45')).toBe(3)
    expect(calcularTempoEsperaMinutos('19:45', '19:45')).toBe(0)
    expect(calcularTempoEsperaMinutos('20:10', '19:45')).toBe(25)
  })

  it('trata virada de meia-noite', () => {
    expect(calcularTempoEsperaMinutos('00:03', '23:58')).toBe(5)
  })

  it('retorna 0 para previsões no passado imediato', () => {
    expect(calcularTempoEsperaMinutos('14:05', '14:10')).toBe(0)
  })

  it('formata status e rótulo de tempo dinamicamente', () => {
    const p1 = formatarPrevisao('19:48', '19:45')
    expect(p1.minutos).toBe(3)
    expect(p1.tempo).toBe('3 min')
    expect(p1.status).toBe('Chegando')
    expect(p1.ehDestaque).toBe(true)

    const p2 = formatarPrevisao('19:53', '19:45')
    expect(p2.minutos).toBe(8)
    expect(p2.tempo).toBe('8 min')
    expect(p2.status).toBe('No horário')
    expect(p2.ehDestaque).toBe(false)

    const pVazia = formatarPrevisao(null)
    expect(pVazia.tempo).toBe('Sem previsão')
    expect(pVazia.status).toBe('Sem previsão')
  })
})
