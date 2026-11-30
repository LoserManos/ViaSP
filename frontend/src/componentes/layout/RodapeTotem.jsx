import { useState, useEffect } from 'react'
import { Icone } from '../comuns/Icone'
import { LogoViaSP } from '../comuns/LogoViaSP'
import './RodapeTotem.css'

/**
 * Rodapé fixo do Totem, igual em todas as telas: logo do viaSP, nome e
 * endereço do ponto onde o totem está instalado e o relógio.
 * (Substitui o antigo cabeçalho do topo.)
 *
 * @param {object} props
 * @param {string} [props.nomeParada] - Nome e endereço do ponto (vem de `/api/totem`).
 */
export function RodapeTotem({ nomeParada }) {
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

  return (
    <footer className="viasp-rodape-totem" role="contentinfo">
      <LogoViaSP tamanho="pequeno" mostrarSubtitulo={false} />
      {nomeParada && (
        <span className="viasp-rodape-totem__ponto">{nomeParada}</span>
      )}
      <div
        className="viasp-rodape-totem__relogio"
        role="status"
        aria-label={`Horário atual: ${horaAtual}`}
      >
        <Icone
          nome="relogio"
          tamanho="1.25rem"
          className="viasp-rodape-totem__icone-relogio"
        />
        <span className="viasp-rodape-totem__hora">{horaAtual}</span>
      </div>
    </footer>
  )
}
