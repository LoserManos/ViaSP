import { Botao, Cartao, TextoGrande } from '../base'
import { Icone } from '../comuns/Icone'
import './AvisoInatividade.css'

/**
 * Aviso de retorno iminente à tela inicial por inatividade (US04 / ISS-21.2).
 * Cobre a tela: qualquer toque nele cancela o retorno.
 *
 * @param {object} props
 * @param {number} props.segundosRestantes
 * @param {() => void} props.aoContinuar
 */
export function AvisoInatividade({ segundosRestantes, aoContinuar }) {
  const unidade = segundosRestantes === 1 ? 'segundo' : 'segundos'

  return (
    <div className="viasp-aviso-inatividade" onClick={aoContinuar}>
      <Cartao
        className="viasp-aviso-inatividade__cartao"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="viasp-aviso-inatividade-titulo"
        aria-describedby="viasp-aviso-inatividade-texto"
      >
        <Icone nome="relogio" tamanho="3rem" />
        <TextoGrande
          id="viasp-aviso-inatividade-titulo"
          variante="titulo"
          peso="bold"
        >
          Ainda está por aí?
        </TextoGrande>
        <TextoGrande
          id="viasp-aviso-inatividade-texto"
          variante="destaque"
          cor="secundario"
          aria-live="polite"
        >
          Voltando para o início em {segundosRestantes} {unidade}.
        </TextoGrande>
        <Botao tamanho="grande" onClick={aoContinuar} autoFocus>
          Continuar aqui
        </Botao>
      </Cartao>
    </div>
  )
}
