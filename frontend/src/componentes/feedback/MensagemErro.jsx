import { AvisoErro } from './AvisoErro'

/**
 * Alias de compatibilidade mantido para transições graduais; preferir `AvisoErro` (ISS-20.2).
 */
export function MensagemErro(props) {
  return <AvisoErro {...props} />
}
