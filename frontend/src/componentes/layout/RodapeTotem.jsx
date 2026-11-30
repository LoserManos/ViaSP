import { useState, useEffect } from 'react'
import { Icone } from '../comuns/Icone'
import { LogoViaSP } from '../comuns/LogoViaSP'
import './RodapeTotem.css'

/**
 * Rodapé inferior do Totem.
 *
 * Sem `nomeParada`: relógio à esquerda e indicação de dados em tempo real da SPTrans.
 * Com `nomeParada` (tela inicial): logo do viaSP, endereço completo do ponto e relógio,
 * substituindo o cabeçalho do topo.
 *
 * @param {object} props
 * @param {string} [props.nomeParada] - Nome e endereço do ponto onde o totem está instalado.
 * @param {boolean} [props.comMarca=false] - Exibe o layout com logo e ponto (tela inicial).
 */
export function RodapeTotem({ nomeParada, comMarca = false }) {
  const [horaAtual, setHoraAtual] = useState(() =>
    new Date().toLocaleTimeString('pt-BR', {
      hour: '2-digit',
      minute: '2-digit',
    })
  )

  useEffect(() => {
    const atualizar = () => {
      setHoraAtual(
        new Date().toLocaleTimeString('pt-BR', {
          hour: '2-digit',
          minute: '2-digit',
        })
      )
    }

    const timer = setInterval(atualizar, 1000)
    return () => clearInterval(timer)
  }, [])

  const relogio = (
    <div className="viasp-rodape-totem__relogio">
      <Icone
        nome="relogio"
        tamanho="1.25rem"
        className="viasp-rodape-totem__icone-relogio"
      />
      <span
        className="viasp-rodape-totem__hora"
        aria-label={`Horário atual: ${horaAtual}`}
      >
        {horaAtual}
      </span>
    </div>
  )

  if (comMarca) {
    return (
      <footer
        className="viasp-rodape-totem viasp-rodape-totem--marca"
        role="contentinfo"
      >
        <LogoViaSP tamanho="pequeno" mostrarSubtitulo={false} />
        {nomeParada && (
          <span className="viasp-rodape-totem__ponto">{nomeParada}</span>
        )}
        {relogio}
      </footer>
    )
  }

  return (
    <footer className="viasp-rodape-totem" role="contentinfo">
      {relogio}

      <div className="viasp-rodape-totem__direita">
        <span className="viasp-rodape-totem__ponto-vivo" aria-hidden="true" />
        <span>Dados em tempo real</span>
        <span className="viasp-rodape-totem__divisor" aria-hidden="true">
          •
        </span>
        <strong className="viasp-rodape-totem__sptrans-nome">SPTrans</strong>
      </div>
    </footer>
  )
}
