/**
 * Catálogo centralizado e normalização de erros da aplicação (ISS-13.2 / ISS-20.1 / US08).
 *
 * Corresponde à tabela documentada em docs/produto/catalogo-erros.md.
 */

export const CODIGOS_ERRO = Object.freeze({
  BACKEND_INDISPONIVEL: 'backend_indisponivel',
  SPTRANS_INDISPONIVEL: 'sptrans_indisponivel',
  ERRO_AUTENTICACAO: 'erro_autenticacao',
  TEMPO_ESGOTADO: 'tempo_esgotado',
  SEM_PREVISAO: 'sem_previsao',
  ERRO_SPTRANS: 'erro_sptrans',
  REQUISICAO_INVALIDA: 'requisicao_invalida',
  NAO_IMPLEMENTADO: 'nao_implementado',
  ERRO_DESCONHECIDO: 'erro_desconhecido',
})

const DEFINICOES_CATALOGO = {
  [CODIGOS_ERRO.BACKEND_INDISPONIVEL]: {
    titulo: 'Sem conexão no momento',
    mensagem:
      'Não conseguimos atualizar as informações agora. Toque em tentar novamente em instantes.',
  },
  [CODIGOS_ERRO.SPTRANS_INDISPONIVEL]: {
    titulo: 'Previsões indisponíveis',
    mensagem:
      'O serviço de horários dos ônibus está fora do ar no momento. Tente novamente em instantes.',
  },
  [CODIGOS_ERRO.ERRO_AUTENTICACAO]: {
    titulo: 'Serviço temporariamente indisponível',
    mensagem:
      'Não foi possível consultar os horários agora. Tente novamente em alguns instantes.',
  },
  [CODIGOS_ERRO.TEMPO_ESGOTADO]: {
    titulo: 'A consulta demorou demais',
    mensagem:
      'Os horários demoraram para responder. Toque em tentar novamente.',
  },
  [CODIGOS_ERRO.SEM_PREVISAO]: {
    titulo: 'Sem previsão no momento',
    mensagem:
      'Nenhum ônibus desta linha tem horário previsto agora. Você pode atualizar em instantes.',
    severidade: 'aviso',
  },
  [CODIGOS_ERRO.ERRO_SPTRANS]: {
    titulo: 'Previsões indisponíveis',
    mensagem:
      'O serviço de horários dos ônibus está fora do ar no momento. Tente novamente em instantes.',
  },
  [CODIGOS_ERRO.REQUISICAO_INVALIDA]: {
    titulo: 'Não foi possível fazer a consulta',
    mensagem:
      'Não conseguimos consultar esta linha agora. Volte e tente selecionar novamente.',
    tentar_novamente: false,
  },
  [CODIGOS_ERRO.NAO_IMPLEMENTADO]: {
    titulo: 'Opção indisponível',
    mensagem: 'Esta função ainda não está disponível neste ponto.',
    tentar_novamente: false,
    severidade: 'aviso',
  },
  [CODIGOS_ERRO.ERRO_DESCONHECIDO]: {
    titulo: 'Não foi possível atualizar',
    mensagem: 'Aconteceu um imprevisto ao buscar os horários. Tente novamente.',
  },
}

/** Catálogo completo com valores padrão (tentar_novamente: true, severidade: 'erro'). */
export const CATALOGO_ERROS = Object.freeze(
  Object.fromEntries(
    Object.entries(DEFINICOES_CATALOGO).map(([codigo, def]) => [
      codigo,
      Object.freeze({
        codigo,
        tentar_novamente: true,
        severidade: 'erro',
        ...def,
      }),
    ])
  )
)

const ALIASES_CODIGO = {
  falha_conexao: CODIGOS_ERRO.BACKEND_INDISPONIVEL,
  backend_fora_do_ar: CODIGOS_ERRO.BACKEND_INDISPONIVEL,
  timeout: CODIGOS_ERRO.TEMPO_ESGOTADO,
}

const STATUS_HTTP_PARA_CODIGO = {
  401: CODIGOS_ERRO.ERRO_AUTENTICACAO,
  403: CODIGOS_ERRO.ERRO_AUTENTICACAO,
  408: CODIGOS_ERRO.TEMPO_ESGOTADO,
  422: CODIGOS_ERRO.REQUISICAO_INVALIDA,
  500: CODIGOS_ERRO.BACKEND_INDISPONIVEL,
  501: CODIGOS_ERRO.NAO_IMPLEMENTADO,
  502: CODIGOS_ERRO.BACKEND_INDISPONIVEL,
  503: CODIGOS_ERRO.SPTRANS_INDISPONIVEL,
  504: CODIGOS_ERRO.TEMPO_ESGOTADO,
}

function resolverCodigoCatalogo(codigo) {
  if (typeof codigo !== 'string' || !codigo.trim()) return null
  const chave = codigo.trim().toLowerCase()
  const canonico = ALIASES_CODIGO[chave] || chave
  return CATALOGO_ERROS[canonico] ? canonico : null
}

/** Regras ordenadas para classificar um erro em um código do catálogo. */
const REGRAS_CLASSIFICACAO = [
  // 1. Timeout (AbortController / TimeoutError)
  (erro) =>
    erro?.name === 'AbortError' ||
    erro?.name === 'TimeoutError' ||
    /timeout|timed out/i.test(String(erro?.message || ''))
      ? CODIGOS_ERRO.TEMPO_ESGOTADO
      : null,

  // 2. Falha de rede (backend fora do ar)
  (erro) =>
    erro instanceof TypeError &&
    /(^$|fetch|network|load failed|connect)/i.test(String(erro.message || ''))
      ? CODIGOS_ERRO.BACKEND_INDISPONIVEL
      : null,

  // 3. Código estruturado enviado pelo backend (ou alias legado)
  (erro) => resolverCodigoCatalogo(erro?.codigo),

  // 4. Status HTTP de erro sem código conhecido
  (_erro, statusHttp) =>
    statusHttp >= 400
      ? STATUS_HTTP_PARA_CODIGO[statusHttp] || CODIGOS_ERRO.ERRO_DESCONHECIDO
      : null,
]

export function obterEntradaCatalogo(codigo) {
  const canonico = resolverCodigoCatalogo(codigo)
  return CATALOGO_ERROS[canonico || CODIGOS_ERRO.ERRO_DESCONHECIDO]
}

export class ErroViaSP extends Error {
  constructor({
    codigo,
    titulo,
    mensagem,
    tentar_novamente,
    severidade,
    statusHttp = 0,
  }) {
    const entrada = obterEntradaCatalogo(codigo)
    super(mensagem || entrada.mensagem)
    this.name = 'ErroViaSP'
    this.codigo = codigo || entrada.codigo
    this.titulo = titulo || entrada.titulo
    this.mensagem = mensagem || entrada.mensagem
    this.tentar_novamente =
      tentar_novamente !== undefined
        ? Boolean(tentar_novamente)
        : entrada.tentar_novamente
    this.severidade = severidade || entrada.severidade
    this.statusHttp = statusHttp
  }
}

export function criarErroCatalogo(codigo, opcoes = {}) {
  const entrada = obterEntradaCatalogo(codigo)
  return new ErroViaSP({
    ...entrada,
    statusHttp: opcoes.statusHttp ?? 0,
    tentar_novamente: opcoes.tentar_novamente ?? entrada.tentar_novamente,
  })
}

/**
 * Converte qualquer erro (rede, timeout, HTTP ou JSON do backend) em ErroViaSP
 * usando as mensagens amigáveis do catálogo.
 */
export function normalizarErro(erro) {
  if (erro instanceof ErroViaSP) return erro

  const statusHttp = Number(erro?.statusHttp || erro?.status || 0)

  for (const classificar of REGRAS_CLASSIFICACAO) {
    const codigo = classificar(erro, statusHttp)
    if (codigo) {
      return criarErroCatalogo(codigo, {
        statusHttp:
          statusHttp || (codigo === CODIGOS_ERRO.TEMPO_ESGOTADO ? 408 : 0),
        tentar_novamente: erro?.tentar_novamente,
      })
    }
  }

  // Preserva erros específicos fora do catálogo público (ex.: MODO_DEV_DESLIGADO)
  if (erro && typeof erro === 'object' && erro.mensagem) {
    return new ErroViaSP({
      codigo: erro.codigo
        ? String(erro.codigo)
        : CODIGOS_ERRO.ERRO_DESCONHECIDO,
      titulo: erro.titulo,
      mensagem: String(erro.mensagem),
      tentar_novamente: erro.tentar_novamente ?? true,
      severidade: erro.severidade,
      statusHttp,
    })
  }

  return criarErroCatalogo(CODIGOS_ERRO.ERRO_DESCONHECIDO, { statusHttp: 500 })
}

const PADROES_ERRO_PREVISAO = [
  [/autentic|token/i, CODIGOS_ERRO.ERRO_AUTENTICACAO],
  [/tempo|timeout/i, CODIGOS_ERRO.TEMPO_ESGOTADO],
]

/**
 * Interpreta o payload HTTP 200 de GET /api/previsoes (docs/produto/api.md §4),
 * retornando ErroViaSP quando estado === "falha" ou cache desatualizado por erro.
 */
export function extrairErroDePrevisao(consulta) {
  const temFalha =
    consulta?.estado === 'falha' ||
    Boolean(consulta?.desatualizado && consulta?.mensagem_erro)
  if (!temFalha) return null

  const texto = String(consulta.mensagem_erro || '')
  const match = PADROES_ERRO_PREVISAO.find(([regex]) => regex.test(texto))
  const codigo =
    resolverCodigoCatalogo(consulta.codigo_erro) ||
    match?.[1] ||
    CODIGOS_ERRO.SPTRANS_INDISPONIVEL

  return criarErroCatalogo(codigo, { statusHttp: 200 })
}
