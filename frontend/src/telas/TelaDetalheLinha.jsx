import { useState, useEffect, useRef } from 'react'
import { Icon } from '../componentes/comuns/Icone'
import { AvisoErro } from '../componentes/feedback/AvisoErro'
import {
  obterPrevisoes,
  listarParadasDaLinha,
  obterTotem,
  calcularTempoEsperaMinutos,
} from '../servicos/api'
import {
  CODIGOS_ERRO,
  extrairErroDePrevisao,
  normalizarErro,
} from '../servicos/erro'
import { coresDaLinha } from '../servicos/coresLinha'
import { useArrastarParaRolar } from '../hooks/useArrastarParaRolar'
import './TelaDetalheLinha.css'

const MIN_PER_STOP = 2.5
// Quantos ônibus a caminho aparecem na tela (painel e diagrama)
const MAX_ONIBUS_EXIBIDOS = 3

const clockIn = (min) => {
  if (min === null || min === undefined || isNaN(min)) return ''
  return new Date(Date.now() + min * 60000).toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  })
}

/**
 * Tela de Detalhes da Linha (US03 / US06 / US07).
 * Carrega dinamicamente as paradas (itinerário) e previsões de chegada via API.
 */
export function TelaDetalheLinha({
  linha,
  aoVoltar,
  aoAbrirMapa,
  intervaloPollingMs = 30000,
  limiteDesatualizadoMs = 300000,
}) {
  const handlerBack = aoVoltar || (() => {})
  const handlerMap = aoAbrirMapa || (() => {})
  const code = linha?.numero || ''
  const linhaAtiva = linha || null

  const [paradas, setParadas] = useState([])
  const [carregandoParadas, setCarregandoParadas] = useState(true)
  const [erroParadas, setErroParadas] = useState(null)
  const [tentandoParadas, setTentandoParadas] = useState(false)
  const [totemParada, setTotemParada] = useState(null)

  const [consultaPrevisao, setConsultaPrevisao] = useState(null)
  const [carregandoPrevisao, setCarregandoPrevisao] = useState(true)
  const [erroPrevisao, setErroPrevisao] = useState(null)
  const [tentandoPrevisao, setTentandoPrevisao] = useState(false)
  const [agora, setAgora] = useState(() => Date.now())
  const [timestampPrevisao, setTimestampPrevisao] = useState(() => Date.now())
  const ultimaPrevisaoRef = useRef(null)

  // Itinerário em caixa de altura fixa: rola por dentro (dedo, roda ou arrastando com o
  // mouse) para o painel do próximo ônibus ficar sempre à vista
  const itinerarioRef = useRef(null)
  const itinerarioCentradoRef = useRef(null)
  const arrastarItinerario = useArrastarParaRolar()

  // Toda vez que a tela abre, centraliza o itinerário na parada do totem ("Você está aqui").
  // Roda uma vez por abertura/linha: a atualização das previsões não mexe na rolagem.
  useEffect(() => {
    const caixa = itinerarioRef.current
    if (!caixa) return
    const chave = `${linhaAtiva?.codigo ?? code}-${linhaAtiva?.sentido ?? ''}`
    if (itinerarioCentradoRef.current === chave) return
    const aqui = caixa.querySelector('.line-stop.here')
    if (!aqui) return
    itinerarioCentradoRef.current = chave
    const retanguloAqui = aqui.getBoundingClientRect()
    const centroAqui =
      retanguloAqui.top -
      caixa.getBoundingClientRect().top +
      caixa.scrollTop +
      retanguloAqui.height / 2
    // O navegador limita ao começo/fim da lista quando a parada está perto das pontas
    caixa.scrollTop = Math.max(0, centroAqui - caixa.clientHeight / 2)
  })

  // Timer de contagem regressiva local (ISS-18.3)
  useEffect(() => {
    const tickId = setInterval(() => {
      setAgora(Date.now())
    }, 1000)

    return () => {
      clearInterval(tickId)
    }
  }, [])

  const carregarPrevisoes = async () => {
    if (!linhaAtiva?.codigo) return
    if (!ultimaPrevisaoRef.current) setCarregandoPrevisao(true)
    setTentandoPrevisao(true)
    try {
      const dados = await obterPrevisoes(linhaAtiva.codigo)
      const falhaPayload = extrairErroDePrevisao(dados)
      if (dados?.estado === 'falha') {
        setErroPrevisao(falhaPayload)
        return
      }
      ultimaPrevisaoRef.current = dados
      setConsultaPrevisao(dados)
      setTimestampPrevisao(Date.now())
      setErroPrevisao(falhaPayload)
    } catch (err) {
      setErroPrevisao(normalizarErro(err))
    } finally {
      setCarregandoPrevisao(false)
      setTentandoPrevisao(false)
    }
  }

  const carregarParadas = async () => {
    if (!linhaAtiva?.codigo) return
    if (paradas.length === 0) setCarregandoParadas(true)
    setTentandoParadas(true)
    try {
      const dados = await listarParadasDaLinha(linhaAtiva.codigo, {
        numero: linhaAtiva.numero,
        sentido: linhaAtiva.sentido,
        destino: linhaAtiva.destino,
      })
      setParadas(Array.isArray(dados) ? dados : [])
      setErroParadas(null)
    } catch (err) {
      setErroParadas(normalizarErro(err))
    } finally {
      setCarregandoParadas(false)
      setTentandoParadas(false)
    }
  }

  // Carrega informações da parada atual do totem
  useEffect(() => {
    let ativo = true
    obterTotem()
      .then((t) => {
        if (ativo && t?.parada) {
          setTotemParada(t.parada)
        }
      })
      .catch(() => {})
    return () => {
      ativo = false
    }
  }, [])

  // Carrega paradas e previsões ao montar ou quando a linha mudar
  useEffect(() => {
    let ativo = true
    if (!linhaAtiva?.codigo) return

    Promise.resolve().then(() => {
      if (ativo) {
        setCarregandoParadas(true)
        setErroParadas(null)
        setCarregandoPrevisao(true)
        setErroPrevisao(null)
      }
    })

    listarParadasDaLinha(linhaAtiva.codigo, {
      numero: linhaAtiva.numero,
      sentido: linhaAtiva.sentido,
      destino: linhaAtiva.destino,
    })
      .then((dados) => {
        if (ativo) {
          setParadas(Array.isArray(dados) ? dados : [])
          setCarregandoParadas(false)
        }
      })
      .catch((err) => {
        if (ativo) {
          setErroParadas(normalizarErro(err))
          setCarregandoParadas(false)
        }
      })

    obterPrevisoes(linhaAtiva.codigo)
      .then((dados) => {
        if (ativo) {
          const falhaPayload = extrairErroDePrevisao(dados)
          if (dados?.estado === 'falha') {
            setErroPrevisao(falhaPayload)
          } else {
            ultimaPrevisaoRef.current = dados
            setConsultaPrevisao(dados)
            setTimestampPrevisao(Date.now())
            setErroPrevisao(falhaPayload)
          }
          setCarregandoPrevisao(false)
        }
      })
      .catch((err) => {
        if (ativo) {
          setErroPrevisao(normalizarErro(err))
          setCarregandoPrevisao(false)
        }
      })

    return () => {
      ativo = false
    }
  }, [
    linhaAtiva?.codigo,
    linhaAtiva?.destino,
    linhaAtiva?.numero,
    linhaAtiva?.sentido,
  ])

  // Atualização periódica automática (polling) das previsões (ISS-18.2)
  useEffect(() => {
    if (!linhaAtiva?.codigo || !intervaloPollingMs || intervaloPollingMs <= 0) {
      return
    }

    let ativo = true
    const timerId = setInterval(async () => {
      try {
        const dados = await obterPrevisoes(linhaAtiva.codigo)
        if (ativo) {
          const falhaPayload = extrairErroDePrevisao(dados)
          if (dados?.estado === 'falha') {
            setErroPrevisao(falhaPayload)
            return
          }
          const anterior = ultimaPrevisaoRef.current
          const refAntiga = anterior?.horario_referencia
          const refNova = dados?.horario_referencia
          const prevAntigas = (anterior?.previsoes || [])
            .map((p) => p.horario_previsto)
            .join(',')
          const prevNovas = (dados?.previsoes || [])
            .map((p) => p.horario_previsto)
            .join(',')
          const mudou =
            !anterior ||
            refAntiga !== refNova ||
            prevAntigas !== prevNovas ||
            dados?.desatualizado !== anterior?.desatualizado

          if (mudou) {
            setTimestampPrevisao(Date.now())
          }
          ultimaPrevisaoRef.current = dados
          setConsultaPrevisao(dados)
          setErroPrevisao(falhaPayload)
        }
      } catch (err) {
        if (ativo) setErroPrevisao(normalizarErro(err))
      }
    }, intervaloPollingMs)

    return () => {
      ativo = false
      clearInterval(timerId)
    }
  }, [linhaAtiva?.codigo, intervaloPollingMs])

  if (!linha) {
    return (
      <section className="map-section line-screen">
        <div className="section-header line-header">
          <button
            type="button"
            className="action-button back-button"
            onClick={handlerBack}
            aria-label="Voltar para a lista de linhas"
          >
            <span className="back-icon">
              <Icon name="arrow" size={20} />
            </span>
            Voltar
          </button>
        </div>
        <div className="line-panel" style={{ padding: '24px' }}>
          <strong>Nenhuma linha selecionada.</strong>
        </div>
      </section>
    )
  }

  const from = linhaAtiva.origem || ''
  const to = linhaAtiva.destino || ''
  const hours = linhaAtiva.horario_funcionamento
  const headway = linhaAtiva.intervalo_medio

  const totemParadaNome = totemParada?.nome || ''
  const totemCodigo = totemParada?.codigo

  // Converte a lista de paradas da API para o formato visual esperado pelo diagrama
  const stopsBase =
    paradas.length > 0
      ? paradas.map((p) => {
          const name = p.nome || p.name || 'Parada'
          let transfer = p.transfer
          if (!transfer && /metr[oô]/i.test(name)) {
            const m = name.match(/L\d+/i)
            transfer = m ? m[0] : 'Metrô'
          }
          return {
            name,
            transfer,
            access: p.access === true,
            codigo: p.codigo,
          }
        })
      : [
          { name: from },
          { name: totemParadaNome, codigo: totemCodigo },
          { name: to },
        ].filter((s) => s.name)

  const stops = stopsBase
  const towards = to

  // Cor da linha: a da área da SPTrans (1º dígito do número), igual à da lista
  const coresLinha = coresDaLinha(code)
  const color = coresLinha.fundo

  // Processa as previsões reais vindas da SPTrans com contagem regressiva local (ISS-18.3)
  const minutosDecorridos = Math.max(
    0,
    Math.floor((agora - timestampPrevisao) / 60000)
  )

  // Verificação de dado desatualizado (ISS-18.4 / ISS-20.3)
  const dadoDesatualizado = Boolean(
    (erroPrevisao && consultaPrevisao) ||
    consultaPrevisao?.desatualizado ||
    (timestampPrevisao && agora - timestampPrevisao > limiteDesatualizadoMs)
  )
  const previsoesProcessadas = (consultaPrevisao?.previsoes || []).map((p) => {
    const minutosBase = calcularTempoEsperaMinutos(
      p.horario_previsto,
      consultaPrevisao?.horario_referencia
    )
    const minutosAjustados =
      minutosBase !== null ? Math.max(0, minutosBase - minutosDecorridos) : null

    return {
      ...p,
      minutos: minutosAjustados ?? 0,
    }
  })

  previsoesProcessadas.sort((a, b) => a.minutos - b.minutos)
  // Mostra no máximo os 3 próximos ônibus (próximo, "Depois" e 3º veículo); os demais ficam de fora
  previsoesProcessadas.splice(MAX_ONIBUS_EXIBIDOS)

  const primeiraPrevisao = previsoesProcessadas[0] || null
  const firstEta = primeiraPrevisao ? primeiraPrevisao.minutos : null
  const firstHorario =
    primeiraPrevisao?.horario_previsto ||
    (firstEta !== null ? clockIn(firstEta) : null)
  const departures = previsoesProcessadas.map((p) => p.minutos)

  // Localiza o índice da parada atual na ordem ativa do trajeto
  let hereIdx = stops.findIndex(
    (s) =>
      (totemCodigo &&
        (s.codigo === totemCodigo ||
          String(s.codigo) === String(totemCodigo))) ||
      (totemParadaNome &&
        s.name &&
        s.name.toLowerCase() === totemParadaNome.toLowerCase()) ||
      (totemParadaNome &&
        s.name &&
        s.name.toLowerCase().includes(totemParadaNome.toLowerCase()))
  )

  if (hereIdx === -1 && totemParadaNome) {
    const palavras = totemParadaNome
      .toLowerCase()
      .split(/[\s,—-]+/)
      .filter((w) => w.length > 3)
    if (palavras.length > 0) {
      hereIdx = stops.findIndex((s) => {
        const nomeLower = (s.name || '').toLowerCase()
        return palavras.some((p) => nomeLower.includes(p))
      })
    }
  }

  const totemNoItinerario = hereIdx !== -1

  const buses = totemNoItinerario
    ? departures
        .map((eta) => ({ eta, pos: hereIdx - eta / MIN_PER_STOP }))
        .filter((b) => b.pos >= 0)
    : []
  const ROW = 64

  return (
    <section
      className="map-section line-screen"
      aria-labelledby="line-title"
      style={{ '--line-color': color, '--line-text': coresLinha.texto }}
    >
      <div className="section-header line-header">
        <button
          type="button"
          className="action-button back-button"
          onClick={handlerBack}
          aria-label="Voltar para a lista de linhas"
        >
          <span className="back-icon">
            <Icon name="arrow" size={20} />
          </span>
          Voltar
        </button>

        <div className="line-title-group">
          <span className="line-code">
            <Icon name="bus" size={26} />
            {code}
          </span>
          <div>
            <div className="section-label">
              <Icon name="route" size={19} /> Linha de ônibus
            </div>
            <h2 id="line-title">Destino: {towards}</h2>
            {from && to && (
              <div className="sr-only">
                Sentido: {from} → {to}
              </div>
            )}
          </div>
        </div>

        {/* Logo abaixo de "Voltar | linha", para ficar sempre à mão */}
        <button
          type="button"
          className="detail-cta line-header-mapa"
          onClick={handlerMap}
        >
          <Icon name="mapa" size={20} /> Ver linha no mapa
        </button>
      </div>

      <div className="map-body line-body">
        {/* Diagrama Interativo do Itinerário */}
        <div
          className="line-diagram-wrap"
          ref={itinerarioRef}
          tabIndex={0}
          aria-label="Itinerário da linha (role para ver todas as paradas)"
          {...arrastarItinerario}
        >
          <div className="line-diagram-head">
            <span>
              {stops.length} paradas · {stops[0]?.name} → {towards}
            </span>
            <span className="updated">
              <span />{' '}
              {consultaPrevisao?.horario_referencia
                ? `Atualizado às ${consultaPrevisao.horario_referencia}`
                : 'Posição ao vivo'}
            </span>
          </div>

          {carregandoParadas && paradas.length === 0 ? (
            <div className="line-loading-box" role="status">
              <div className="line-loading-spinner" aria-hidden="true" />
              <span>Carregando itinerário da linha...</span>
            </div>
          ) : erroParadas && paradas.length === 0 ? (
            <AvisoErro
              erro={erroParadas}
              tentando={tentandoParadas}
              aoTentarNovamente={carregarParadas}
            />
          ) : (
            <div className="line-diagram" style={{ '--row': `${ROW}px` }}>
              <span className="line-track" aria-hidden="true">
                <span
                  className="line-track-done"
                  style={{ height: `${Math.max(hereIdx, 0) * ROW}px` }}
                />
              </span>

              {buses.map((b) => (
                <span
                  key={b.eta}
                  className="line-bus"
                  style={{ top: `${b.pos * ROW + ROW / 2}px` }}
                  aria-hidden="true"
                >
                  <Icon name="bus" size={16} />
                  <b>{b.eta} min</b>
                </span>
              ))}

              {!totemNoItinerario && stops.length > 0 && (
                <p className="line-aviso-posicao" role="note">
                  Este ponto não aparece no itinerário desta linha. Os horários
                  ao lado valem para a parada do totem.
                </p>
              )}

              <ol className="line-stops">
                {stops.map((s, i) => {
                  const state =
                    i < hereIdx ? 'past' : i === hereIdx ? 'here' : 'next'
                  return (
                    <li
                      key={`${s.codigo || s.name}-${i}`}
                      className={`line-stop ${state} ${i === stops.length - 1 ? 'terminal' : ''} ${i === 0 ? 'start' : ''}`}
                    >
                      <span className="line-node" aria-hidden="true" />
                      <div className="line-stop-text">
                        <strong>{s.name}</strong>
                        <span className="line-stop-meta">
                          {state === 'here' && (
                            <em className="here-tag">Você está aqui</em>
                          )}
                          {s.transfer && (
                            <span className="metro-tag">
                              <Icon name="route" size={13} /> Metrô {s.transfer}
                            </span>
                          )}
                          {s.access && (
                            <span
                              className="access-tag"
                              title="Parada acessível"
                            >
                              <Icon name="accessibility" size={14} />
                              <span className="sr-only">Parada acessível</span>
                            </span>
                          )}
                        </span>
                      </div>

                      <span className="line-stop-time">
                        {state === 'next' ? (
                          firstEta !== null && totemNoItinerario ? (
                            <>
                              {clockIn(
                                Math.round(
                                  firstEta + (i - hereIdx) * MIN_PER_STOP
                                )
                              )}
                              <small>
                                +{Math.round((i - hereIdx) * MIN_PER_STOP)} min
                              </small>
                            </>
                          ) : null
                        ) : state === 'here' ? (
                          firstEta !== null ? (
                            <>
                              {firstHorario}
                              <small>embarque</small>
                            </>
                          ) : (
                            <small>embarque</small>
                          )
                        ) : null}
                      </span>
                    </li>
                  )
                })}
              </ol>
            </div>
          )}
        </div>

        {/* Painel Lateral com Próximas Chegadas */}
        <aside className="map-detail line-panel" aria-live="polite">
          {dadoDesatualizado && !erroPrevisao && (
            <div className="line-stale-alert" role="alert">
              <Icon name="alerta" size={20} />
              <div className="line-stale-alert-text">
                <strong>Previsão desatualizada</strong>
                <p>
                  As informações de chegada podem não refletir o momento real.
                </p>
              </div>
            </div>
          )}

          <div className="line-next">
            <div className="line-next-top">
              <span className="line-next-label">
                Próximo ônibus nesta parada
              </span>
              {consultaPrevisao?.horario_referencia && (
                <span className="line-update-badge">
                  Atualizado às {consultaPrevisao.horario_referencia}
                </span>
              )}
            </div>
            {firstEta !== null ? (
              <>
                <strong className={firstEta <= 3 ? 'soon' : ''}>
                  {firstEta}
                  <small> min</small>
                </strong>
                <span>
                  Sentido <b>{towards}</b> · às {firstHorario}
                </span>
              </>
            ) : carregandoPrevisao ? (
              <span>Carregando previsão...</span>
            ) : erroPrevisao ? (
              <span>Previsão indisponível no momento</span>
            ) : (
              <AvisoErro
                codigo={CODIGOS_ERRO.SEM_PREVISAO}
                tentando={tentandoPrevisao}
                aoTentarNovamente={carregarPrevisoes}
              />
            )}
          </div>

          {previsoesProcessadas.length > 1 ? (
            <ul className="line-departures">
              {previsoesProcessadas.slice(1).map((p, idx) => (
                <li key={p.veiculo?.prefixo || idx}>
                  <span>{idx === 0 ? 'Depois' : `${idx + 2}º veículo`}</span>
                  <strong>{p.minutos} min</strong>
                  <small>{p.horario_previsto}</small>
                </li>
              ))}
            </ul>
          ) : null}

          {/* Aviso de erro das previsões com botão Tentar novamente (US08 / ISS-20.3) */}
          {erroPrevisao && (
            <AvisoErro
              erro={erroPrevisao}
              dadosDesatualizados={firstEta !== null}
              tentando={tentandoPrevisao}
              aoTentarNovamente={carregarPrevisoes}
            />
          )}

          <dl className="line-facts">
            {hours && (
              <div>
                <dt>Funcionamento</dt>
                <dd>{hours}</dd>
              </div>
            )}
            {headway && (
              <div>
                <dt>Intervalo médio</dt>
                <dd>{headway} min</dd>
              </div>
            )}
            <div>
              <dt>Até o fim (estimativa)</dt>
              <dd>
                {totemNoItinerario
                  ? `${Math.round((stops.length - 1 - hereIdx) * MIN_PER_STOP)} min`
                  : '—'}
              </dd>
            </div>
          </dl>

        </aside>
      </div>
    </section>
  )
}
