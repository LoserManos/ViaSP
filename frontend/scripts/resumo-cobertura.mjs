// Converte coverage/coverage-summary.json (Vitest) em uma tabela Markdown,
// usada no resumo do job e no comentário de cobertura do PR (ISS-30).
import { readFileSync } from 'node:fs'
import { relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const resumo = JSON.parse(
  readFileSync(new URL('../coverage/coverage-summary.json', import.meta.url))
)
const raiz = fileURLToPath(new URL('..', import.meta.url))

const pct = (m) => `${m.pct.toFixed(1)}%`
const linhas = Object.entries(resumo)
  .filter(([arquivo]) => arquivo !== 'total')
  .map(([arquivo, m]) => [relative(raiz, arquivo), m])
  .sort(([a], [b]) => a.localeCompare(b))

const tabela = [
  '### Cobertura do frontend',
  '',
  '| Arquivo | Linhas | Instruções | Funções | Ramos |',
  '| :--- | ---: | ---: | ---: | ---: |',
  ...linhas.map(
    ([arquivo, m]) =>
      `| \`${arquivo}\` | ${pct(m.lines)} | ${pct(m.statements)} | ${pct(m.functions)} | ${pct(m.branches)} |`
  ),
  `| **Total** | **${pct(resumo.total.lines)}** | **${pct(resumo.total.statements)}** | **${pct(resumo.total.functions)}** | **${pct(resumo.total.branches)}** |`,
]

console.log(tabela.join('\n'))
