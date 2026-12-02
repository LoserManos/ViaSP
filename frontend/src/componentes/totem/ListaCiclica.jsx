import { useEffect, useRef, useState } from 'react'
import { Icone } from '../comuns/Icone'
import './ListaCiclica.css'

const LIMIAR_ARRASTE_PX = 8

const DURACAO_ENCAIXE_MS = 260
const DURACAO_SUMICO_MS = 180

const modulo = (valor, n) => ((valor % n) + n) % n

const proximoQuadro = (funcao) =>
  typeof window !== 'undefined' && window.requestAnimationFrame
    ? window.requestAnimationFrame(funcao)
    : setTimeout(funcao, 16)

/**
 * Janela de altura fixa que mostra sempre `visiveis` itens de uma lista e
 * gira de forma cíclica: arrastando (toque ou mouse), rolando a roda do mouse
 * ou com as setas do teclado, depois do último item vem o primeiro de novo.
 *
 * Em repouso só os itens visíveis ficam no DOM (sem cópias). Durante o arraste
 * e a animação entram mais dois itens, acima e abaixo, ocultos de leitores de
 * tela, para a transição ficar contínua.
 *
 * @param {object} props
 * @param {Array<object>} props.itens - Itens da lista, na ordem.
 * @param {(item: object) => string | number} props.chave - Identificador estável de cada item.
 * @param {(item: object) => import('react').ReactNode} props.renderizarItem - Desenha um item.
 * @param {number} [props.visiveis=5] - Quantos itens aparecem na janela.
 * @param {(inicio: number) => void} [props.aoMover] - Informa o índice do primeiro item visível.
 * @param {string} [props.rotulo] - Nome acessível da lista.
 * @param {number} [props.voltarAoInicioMs=10000] - Sem mexer na lista por esse tempo, ela
 *   volta sozinha para o primeiro item. 0 desliga.
 */
export function ListaCiclica({
  itens,
  chave,
  renderizarItem,
  visiveis = 5,
  aoMover,
  rotulo = 'Lista',
  voltarAoInicioMs = 10000,
}) {
  const total = itens.length
  const ciclica = total > visiveis
  const [inicio, setInicio] = useState(0)
  // Deslocamento em "passos" (altura de um item + espaço), relativo à posição de repouso
  const [deslocamento, setDeslocamento] = useState(0)
  const [emMovimento, setEmMovimento] = useState(false)
  const [animando, setAnimando] = useState(false)
  const [sumindo, setSumindo] = useState(false)

  const janelaRef = useRef(null)
  const arraste = useRef(null)
  const ignorarClique = useRef(false)
  const timerEncaixe = useRef(null)

  const timerVolta = useRef(null)

  useEffect(
    () => () => {
      clearTimeout(timerEncaixe.current)
      clearTimeout(timerVolta.current)
    },
    []
  )

  const inicioSeguro = total > 0 ? modulo(inicio, total) : 0

  useEffect(() => {
    aoMover?.(inicioSeguro)
  }, [inicioSeguro, aoMover])

  // Parada fora do início por voltarAoInicioMs: some, volta ao primeiro item e reaparece.
  // Qualquer movimento muda inicio/emMovimento e reinicia a contagem.
  useEffect(() => {
    if (!ciclica || !voltarAoInicioMs || emMovimento || inicioSeguro === 0) {
      return undefined
    }
    const timer = setTimeout(() => {
      setSumindo(true)
      clearTimeout(timerVolta.current)
      timerVolta.current = setTimeout(() => {
        setInicio(0)
        setSumindo(false)
      }, DURACAO_SUMICO_MS)
    }, voltarAoInicioMs)
    return () => clearTimeout(timer)
  }, [ciclica, voltarAoInicioMs, emMovimento, inicioSeguro])

  // Termina a animação de encaixe e volta a deixar só os itens visíveis no DOM
  const finalizarMovimento = () => {
    clearTimeout(timerEncaixe.current)
    setAnimando(false)
    setEmMovimento(false)
    setDeslocamento(0)
  }

  // Anima do deslocamento residual até 0 (posição encaixada)
  const encaixar = (residual) => {
    if (Math.abs(residual) < 0.001) {
      finalizarMovimento()
      return
    }
    setAnimando(false)
    setDeslocamento(residual)
    proximoQuadro(() => {
      proximoQuadro(() => {
        setAnimando(true)
        setDeslocamento(0)
      })
    })
    // Garante o fim mesmo sem transitionend (ex.: animações reduzidas)
    clearTimeout(timerEncaixe.current)
    timerEncaixe.current = setTimeout(
      finalizarMovimento,
      DURACAO_ENCAIXE_MS + 120
    )
  }

  // Avança (+1) ou volta (-1) um item, com animação
  const mover = (passos) => {
    if (!ciclica || animando || sumindo) return
    setEmMovimento(true)
    setInicio((atual) => atual + passos)
    encaixar(passos)
  }

  const medirPasso = () => {
    const itensDom = janelaRef.current?.querySelectorAll(
      '.viasp-lista-ciclica__item'
    )
    if (!itensDom || itensDom.length < 2) return 0
    return (
      itensDom[1].getBoundingClientRect().top -
      itensDom[0].getBoundingClientRect().top
    )
  }

  const aoPressionar = (evento) => {
    if (!ciclica || animando || sumindo) return
    if (evento.pointerType === 'mouse' && evento.button !== 0) return
    arraste.current = {
      id: evento.pointerId,
      yInicial: evento.clientY,
      passoPx: medirPasso(),
      ativo: false,
      deslocamentoBase: 0,
    }
  }

  const aoMoverPonteiro = (evento) => {
    const estado = arraste.current
    if (!estado || estado.id !== evento.pointerId || !estado.passoPx) return
    const dy = evento.clientY - estado.yInicial

    if (!estado.ativo) {
      if (Math.abs(dy) < LIMIAR_ARRASTE_PX) return
      estado.ativo = true
      ignorarClique.current = true
      janelaRef.current?.setPointerCapture?.(evento.pointerId)
      setAnimando(false)
      setEmMovimento(true)
    }

    let fracao = estado.deslocamentoBase + dy / estado.passoPx
    // Passou de um item inteiro: gira a lista e mantém o dedo no mesmo lugar
    let giro = 0
    while (fracao <= -1) {
      fracao += 1
      giro += 1
    }
    while (fracao >= 1) {
      fracao -= 1
      giro -= 1
    }
    if (giro !== 0) {
      setInicio((atual) => atual + giro)
      estado.deslocamentoBase = fracao
      estado.yInicial = evento.clientY
    }
    setDeslocamento(fracao)
  }

  const aoSoltar = (evento) => {
    const estado = arraste.current
    arraste.current = null
    if (!estado || estado.id !== evento.pointerId || !estado.ativo) return
    janelaRef.current?.releasePointerCapture?.(evento.pointerId)

    const fracao =
      estado.deslocamentoBase +
      (evento.clientY - estado.yInicial) / estado.passoPx
    if (fracao < -0.35) {
      setInicio((atual) => atual + 1)
      encaixar(fracao + 1)
    } else if (fracao > 0.35) {
      setInicio((atual) => atual - 1)
      encaixar(fracao - 1)
    } else {
      encaixar(fracao)
    }
  }

  // Depois de arrastar, o "clique" de soltar não deve abrir a linha
  const aoCliqueCaptura = (evento) => {
    if (ignorarClique.current) {
      ignorarClique.current = false
      evento.stopPropagation()
      evento.preventDefault()
    }
  }

  const aoRolar = (evento) => {
    if (!ciclica || Math.abs(evento.deltaY) < 4) return
    mover(evento.deltaY > 0 ? 1 : -1)
  }

  const aoTeclar = (evento) => {
    if (!ciclica) return
    if (evento.key === 'ArrowDown') {
      evento.preventDefault()
      mover(1)
    } else if (evento.key === 'ArrowUp') {
      evento.preventDefault()
      mover(-1)
    }
  }

  // Quais posições desenhar: em repouso só as visíveis; em movimento, uma a mais em cima e embaixo
  const posicoes = []
  if (ciclica) {
    const primeira = emMovimento ? -1 : 0
    const ultima = emMovimento ? visiveis : visiveis - 1
    for (let p = primeira; p <= ultima; p += 1) posicoes.push(p)
  } else {
    for (let p = 0; p < total; p += 1) posicoes.push(p)
  }

  const deslocamentoTrilho = ciclica && emMovimento ? deslocamento - 1 : 0

  return (
    <div className="viasp-lista-ciclica">
      <div
        ref={janelaRef}
        className={`viasp-lista-ciclica__janela ${
          ciclica ? 'viasp-lista-ciclica__janela--ciclica' : ''
        }`}
        style={{ '--lista-visiveis': visiveis }}
        role="list"
        aria-label={rotulo}
        onPointerDown={aoPressionar}
        onPointerMove={aoMoverPonteiro}
        onPointerUp={aoSoltar}
        onPointerCancel={aoSoltar}
        onClickCapture={aoCliqueCaptura}
        onWheel={aoRolar}
        onKeyDown={aoTeclar}
      >
        <div
          className={[
            'viasp-lista-ciclica__trilho',
            animando && 'viasp-lista-ciclica__trilho--animando',
            sumindo && 'viasp-lista-ciclica__trilho--sumindo',
          ]
            .filter(Boolean)
            .join(' ')}
          style={{
            transform: deslocamentoTrilho
              ? `translateY(calc(${deslocamentoTrilho} * var(--lista-passo)))`
              : undefined,
          }}
          onTransitionEnd={(evento) => {
            if (evento.target === evento.currentTarget && animando) {
              finalizarMovimento()
            }
          }}
        >
          {posicoes.map((p) => {
            const absoluto = (ciclica ? inicio : 0) + p
            const item = itens[modulo(absoluto, total)]
            const extra = ciclica && (p < 0 || p >= visiveis)
            return (
              <div
                key={`${chave(item)}@${absoluto}`}
                className="viasp-lista-ciclica__item"
                role="listitem"
                aria-hidden={extra || undefined}
                inert={extra || undefined}
              >
                {renderizarItem(item)}
              </div>
            )
          })}
        </div>
      </div>

      {ciclica && (
        <div className="viasp-lista-ciclica__dica">
          <Icone nome="recolher" tamanho="1.25rem" />
          <span>
            {total - visiveis === 1
              ? 'Arraste para ver a outra linha'
              : `Arraste para ver as outras ${total - visiveis} linhas`}
          </span>
        </div>
      )}
    </div>
  )
}
