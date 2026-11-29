import {
  CODIGOS_ERRO,
  ErroViaSP,
  criarErroCatalogo,
  normalizarErro,
} from './erro'

const BASE_URL = import.meta.env?.VITE_API_URL || '/api'
const TIMEOUT_PADRAO_MS = Number(import.meta.env?.VITE_API_TIMEOUT_MS) || 30000
const CABECALHO_DESATUALIZADO = 'X-Dados-Desatualizados'

const MOCKS_PERMITIDOS =
  import.meta.env?.MODE !== 'production' ||
  import.meta.env?.VITE_USAR_MOCKS === 'true'

let usarMocksForcado = import.meta.env?.VITE_USAR_MOCKS === 'true'
let timeoutRequisicaoMs = TIMEOUT_PADRAO_MS

/**
 * Define explicitamente se o cliente deve utilizar mocks ou o backend real.
 * @param {boolean} usarMocks
 */
export function definirModoMock(usarMocks) {
  usarMocksForcado = MOCKS_PERMITIDOS && Boolean(usarMocks)
}

/**
 * Retorna se o cliente está atualmente em modo mock.
 * @returns {boolean}
 */
export function estaUsandoMocks() {
  return usarMocksForcado
}

/**
 * Configura o tempo máximo de espera (em ms) antes de abortar uma requisição HTTP.
 * @param {number} ms
 */
export function definirTimeoutRequisicao(ms) {
  timeoutRequisicaoMs = Number(ms) > 0 ? Number(ms) : TIMEOUT_PADRAO_MS
}

/**
 * Informa se uma resposta retornada pelo cliente veio marcada como desatualizada
 * (via cabeçalho X-Dados-Desatualizados ou campo `desatualizado` do corpo JSON).
 *
 * @param {unknown} dados
 * @returns {boolean}
 */
export function dadosEstaoDesatualizados(dados) {
  return Boolean(dados && typeof dados === 'object' && dados.desatualizado)
}

function anexarFlagDesatualizado(dados, desatualizado) {
  if (!desatualizado || !dados || typeof dados !== 'object') {
    return dados
  }

  if (Array.isArray(dados)) {
    Object.defineProperty(dados, 'desatualizado', {
      value: true,
      enumerable: false,
      configurable: true,
    })
    return dados
  }

  return { ...dados, desatualizado: true }
}

/**
 * Executa fetch com controle de tempo limite via AbortController (ISS-20.1).
 *
 * @param {string} url
 * @param {RequestInit} [opcoes]
 * @returns {Promise<Response>}
 */
async function fetchComTimeout(url, opcoes = {}) {
  const controller = new AbortController()
  let expirou = false
  const timerId = setTimeout(() => {
    expirou = true
    controller.abort()
  }, timeoutRequisicaoMs)

  try {
    return await fetch(url, {
      ...opcoes,
      signal: controller.signal,
    })
  } catch (erro) {
    if (expirou) {
      throw criarErroCatalogo(CODIGOS_ERRO.TEMPO_ESGOTADO, { statusHttp: 408 })
    }
    throw erro
  } finally {
    clearTimeout(timerId)
  }
}

/**
 * Helper interno para executar requisições HTTP (ou mocks quando o modo mock está ativo).
 *
 * @template T
 * @param {string} endpoint - Caminho relativo sob /api
 * @param {(mocks: typeof import('../mocks/dadosMock')) => T} obterMock - Monta a resposta a partir
 *   dos dados mockados, carregados sob demanda só quando o modo mock está habilitado (ISS-23.1)
 * @returns {Promise<T>}
 */
async function requisitar(endpoint, obterMock) {
  if (MOCKS_PERMITIDOS && usarMocksForcado) {
    // Simula uma pequena latência realista de rede (50ms)
    await new Promise((resolve) => setTimeout(resolve, 50))
    return obterMock(await import('../mocks/dadosMock'))
  }

  try {
    const resposta = await fetchComTimeout(`${BASE_URL}${endpoint}`, {
      headers: { Accept: 'application/json' },
    })

    if (!resposta.ok) {
      let payloadErro = null
      try {
        payloadErro = await resposta.json()
      } catch {
        // Corpo não é JSON (ex.: proxy sem backend disponível)
      }

      throw normalizarErro({
        status: resposta.status,
        ...(payloadErro || {}),
      })
    }

    const dados = await resposta.json()
    const cabecalhoDesatualizado =
      resposta.headers?.get?.(CABECALHO_DESATUALIZADO) === 'true'
    return anexarFlagDesatualizado(dados, cabecalhoDesatualizado)
  } catch (erro) {
    throw normalizarErro(erro)
  }
}

/**
 * Obtém os dados de identificação do totem e da parada onde está instalado.
 * @returns {Promise<{identificador: string, parada: object}>}
 */
export async function obterTotem() {
  return requisitar('/totem', ({ mockTotem }) => mockTotem)
}

/**
 * Lista as linhas que atendem a parada, com suporte a filtro opcional por termo.
 *
 * @param {string} [termo=''] - Número ou nome da linha para filtragem.
 * @returns {Promise<Array<object>>}
 */
export async function listarLinhas(termo = '') {
  const query = termo.trim() ? `?termo=${encodeURIComponent(termo.trim())}` : ''

  return requisitar(`/linhas${query}`, ({ mockLinhas }) => {
    if (!termo.trim()) return mockLinhas
    const busca = termo.toLowerCase().trim()
    return mockLinhas.filter(
      (l) =>
        l.numero.toLowerCase().includes(busca) ||
        l.destino.toLowerCase().includes(busca) ||
        l.origem.toLowerCase().includes(busca)
    )
  })
}

/**
 * Consulta a lista ordenada de paradas principais atendidas por uma linha (US03).
 *
 * @param {number} codigoLinha
 * @returns {Promise<Array<object>>}
 */
export async function listarParadasDaLinha(codigoLinha, params = {}) {
  const query = new URLSearchParams()
  if (params.numero) query.set('numero', params.numero)
  if (params.sentido) query.set('sentido', String(params.sentido))
  if (params.destino) query.set('destino', params.destino)
  const qs = query.toString() ? `?${query.toString()}` : ''

  return requisitar(
    `/linhas/${codigoLinha}/paradas${qs}`,
    ({ mockParadasPorLinha, mockLinhas, mockTotem }) => {
      if (mockParadasPorLinha[codigoLinha]) {
        return mockParadasPorLinha[codigoLinha]
      }
      const linha = mockLinhas.find((l) => l.codigo === codigoLinha)
      if (linha) {
        return [
          { codigo: 9001, nome: linha.origem, access: true },
          { codigo: 9002, nome: 'Av. Central, 500', access: true },
          mockTotem.parada,
          { codigo: 9003, nome: 'Av. Principal, 1000', access: true },
          { codigo: 9004, nome: linha.destino, access: true },
        ]
      }
      return [mockTotem.parada]
    }
  )
}

/**
 * Consulta a previsão de chegada dos próximos veículos para uma linha (US06/US07).
 *
 * @param {number} codigoLinha
 * @returns {Promise<object>}
 */
export async function obterPrevisoes(codigoLinha) {
  return requisitar(
    `/previsoes?codigo_linha=${codigoLinha}`,
    ({ mockPrevisoes, mockLinhas, mockTotem }) => {
      const previsao = mockPrevisoes[codigoLinha]
      if (previsao) return previsao

      // Mock dinâmico para linhas que não têm fixture específica
      const linha =
        mockLinhas.find((l) => l.codigo === codigoLinha) || mockLinhas[0]
      return {
        parada: mockTotem.parada,
        linha,
        horario_consulta: new Date().toISOString(),
        horario_referencia: '19:50',
        estado: 'sucesso',
        previsoes: [
          { horario_previsto: '19:58', veiculo: { prefixo: '10999' } },
          { horario_previsto: '20:15', veiculo: { prefixo: '10888' } },
        ],
      }
    }
  )
}

/**
 * Calcula os minutos de espera entre o horário previsto e o horário de referência ("HH:MM").
 * Trata virada de meia-noite e não retorna valores negativos.
 *
 * @param {string} horarioPrevisto - Horário no formato "HH:MM".
 * @param {string} [horarioReferencia] - Horário de referência no formato "HH:MM". Se omitido, usa a hora local.
 * @returns {number | null} Minutos de espera ou null se horário for inválido.
 */
export function calcularTempoEsperaMinutos(horarioPrevisto, horarioReferencia) {
  if (!horarioPrevisto || typeof horarioPrevisto !== 'string') return null
  const partesPrev = horarioPrevisto.split(':').map((p) => parseInt(p, 10))
  if (partesPrev.length < 2 || isNaN(partesPrev[0]) || isNaN(partesPrev[1]))
    return null
  const minutosPrev = partesPrev[0] * 60 + partesPrev[1]

  let minutosRef
  if (horarioReferencia && typeof horarioReferencia === 'string') {
    const partesRef = horarioReferencia.split(':').map((p) => parseInt(p, 10))
    if (partesRef.length >= 2 && !isNaN(partesRef[0]) && !isNaN(partesRef[1])) {
      minutosRef = partesRef[0] * 60 + partesRef[1]
    }
  }

  if (minutosRef === undefined) {
    const agora = new Date()
    minutosRef = agora.getHours() * 60 + agora.getMinutes()
  }

  let diferenca = minutosPrev - minutosRef
  if (diferenca < 0) {
    // Trata virada de meia-noite (ex.: 00:03 com referência 23:58 -> +5 min)
    if (diferenca < -720) {
      diferenca += 24 * 60
    } else {
      diferenca = 0
    }
  }
  return diferenca
}

/**
 * Formata os dados de previsão calculando o tempo e rótulo de status.
 *
 * @param {string} [horarioPrevisto] - Horário previsto "HH:MM".
 * @param {string} [horarioReferencia] - Horário de referência "HH:MM".
 * @returns {{ minutos: number, tempo: string, status: string, ehDestaque: boolean }}
 */
export function formatarPrevisao(horarioPrevisto, horarioReferencia) {
  const minutos = calcularTempoEsperaMinutos(horarioPrevisto, horarioReferencia)
  if (minutos === null) {
    return {
      minutos: Infinity,
      tempo: 'Sem previsão',
      status: 'Sem previsão',
      ehDestaque: false,
    }
  }
  const ehDestaque = minutos <= 3
  const status = ehDestaque ? 'Chegando' : 'No horário'
  const tempo = minutos === 0 ? 'Chegando' : `${minutos} min`
  return { minutos, tempo, status, ehDestaque }
}

/**
 * Requisição às rotas /api/dev (modo dev do backend). Sem mock nem fallback:
 * só fazem sentido com o backend rodando com `python -m app --dev`.
 *
 * @param {string} endpoint - Caminho relativo sob /api/dev
 * @param {RequestInit} [opcoes]
 */
async function requisitarDev(endpoint, opcoes = {}) {
  let resposta
  try {
    resposta = await fetchComTimeout(`${BASE_URL}/dev${endpoint}`, {
      ...opcoes,
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
    })
  } catch (erro) {
    throw normalizarErro(erro)
  }

  if (resposta.status === 404 && endpoint.startsWith('/paradas')) {
    throw new ErroViaSP({
      codigo: 'MODO_DEV_DESLIGADO',
      mensagem:
        'Suba o backend com "python -m app --dev" para escolher a parada.',
      tentar_novamente: false,
      statusHttp: 404,
    })
  }
  if (!resposta.ok) {
    let payloadErro = null
    try {
      payloadErro = await resposta.json()
    } catch {
      // Corpo não é JSON
    }
    throw normalizarErro({ status: resposta.status, ...(payloadErro || {}) })
  }
  return resposta.json()
}

/**
 * Paradas do GTFS dentro de uma área do mapa (modo dev).
 *
 * @param {{latMin: number, latMax: number, lonMin: number, lonMax: number}} area
 * @param {number} [limite=500]
 * @returns {Promise<{paradas: Array<object>, truncado: boolean}>}
 */
export async function listarParadasNaArea(
  { latMin, latMax, lonMin, lonMax },
  limite = 500
) {
  const query = new URLSearchParams({
    lat_min: latMin,
    lat_max: latMax,
    lon_min: lonMin,
    lon_max: lonMax,
    limite,
  })
  return requisitarDev(`/paradas?${query}`)
}

/**
 * Troca a parada do totem (modo dev). Vale até o backend reiniciar.
 *
 * @param {number} codigo - Código da parada no GTFS / SPTrans.
 * @returns {Promise<{identificador: string, parada: object}>}
 */
export async function escolherParada(codigo) {
  return requisitarDev('/parada', {
    method: 'PUT',
    body: JSON.stringify({ codigo }),
  })
}
