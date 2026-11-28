import { Botao, Cartao, TextoGrande } from '../base'
import { Icone } from '../comuns/Icone'
import { normalizarErro, obterEntradaCatalogo } from '../../servicos/erro'
import './AvisoErro.css'

/**
 * Componente padronizado de feedback de erro/indisponibilidade com botão
 * "Tentar novamente" (US08 / ISS-20.2).
 *
 * Aceita um erro capturado (`erro`), um código do catálogo (`codigo`) ou
 * `titulo`/`mensagem` explícitos.
 */
export function AvisoErro({
  erro,
  codigo,
  titulo,
  mensagem,
  aoTentarNovamente,
  permitirTentarNovamente,
  tentando = false,
  dadosDesatualizados = false,
  className = '',
}) {
  const origem = codigo
    ? obterEntradaCatalogo(codigo)
    : erro
      ? normalizarErro(erro)
      : obterEntradaCatalogo(null)

  const tituloFinal = titulo || origem.titulo
  const mensagemFinal = mensagem || origem.mensagem
  const ehAviso = origem.severidade === 'aviso'
  const podeTentar =
    (permitirTentarNovamente ?? origem.tentar_novamente) &&
    typeof aoTentarNovamente === 'function'

  const classes = [
    'viasp-aviso-erro',
    ehAviso ? 'viasp-aviso-erro--aviso' : 'viasp-aviso-erro--erro',
    className,
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <Cartao
      className={classes}
      role={ehAviso ? 'status' : 'alert'}
      data-codigo-erro={origem.codigo}
    >
      <Icone
        nome={ehAviso ? 'relogio' : 'alerta'}
        tamanho="2rem"
        className="viasp-aviso-erro__icone"
      />

      <div className="viasp-aviso-erro__conteudo">
        <TextoGrande
          variante="destaque"
          cor={ehAviso ? 'principal' : 'erro'}
          peso="bold"
        >
          {tituloFinal}
        </TextoGrande>

        <TextoGrande variante="corpo" cor="principal">
          {mensagemFinal}
        </TextoGrande>

        {dadosDesatualizados && (
          <TextoGrande
            variante="pequeno"
            cor="secundario"
            className="viasp-aviso-erro__desatualizado"
          >
            Mostrando as últimas informações válidas (desatualizadas).
          </TextoGrande>
        )}
      </div>

      {podeTentar && (
        <Botao
          variante="secundario"
          onClick={aoTentarNovamente}
          desabilitado={tentando}
          ariaLabel="Tentar novamente"
          className="viasp-aviso-erro__botao"
        >
          {tentando ? 'Tentando...' : 'Tentar novamente'}
        </Botao>
      )}
    </Cartao>
  )
}
