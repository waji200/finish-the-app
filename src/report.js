import { styleText } from 'node:util'
import { KINDS } from './index.js'

const paint = (/** @type {any} */ style, /** @type {string} */ text) => (process.env.FORCE_COLOR || (process.stdout.isTTY && !process.env.NO_COLOR) ? styleText(style, text, /** @type {any} */ ({ validateStream: false })) : text)
const COLOR = { 'does nothing yet': 'red', 'goes wrong quietly': 'yellow', 'still looks generated': 'cyan' }

/** @param {ReturnType<typeof import('./index.js').finish>} result @param {{ all?: boolean }} [options] */
export function report({ findings, routes }, { all = false } = {}) {
  if (!findings.length) return `${paint('green', 'Nothing left over that I can see.')}\nNow use it as somebody who has never seen it: sign up, make a mistake, pay, go back.`
  const out = []
  for (const group of /** @type {const} */ (['does nothing yet', 'goes wrong quietly', 'still looks generated'])) {
    const mine = findings.filter((f) => f.group === group)
    if (!mine.length) continue
    out.push(paint([COLOR[group], 'bold'], `${mine.length} ${group.replace(/^\w+/, (w) => (mine.length === 1 ? w : { does: 'do', goes: 'go', still: 'still' }[w] ?? w)).replace('still looks', mine.length === 1 ? 'still looks' : 'still look')}`), '')
    for (const [id, kind] of Object.entries(KINDS)) {
      const these = mine.filter((f) => f.id === id)
      if (!these.length) continue
      out.push(`  ${paint('bold', kind.title)}`)
      const shown = all ? these : these.slice(0, 6)
      for (const f of shown) out.push(`    ${f.what}  ${paint('dim', `${f.file}:${f.line}`)}`)
      if (these.length > shown.length) out.push(paint('dim', `    and ${these.length - shown.length} more, --all shows them`))
      out.push(`    ${paint('green', kind.next)}`, '')
    }
  }
  if (routes === null) out.push(paint('dim', 'I could not find your list of pages, so links between them were not checked.'))
  return out.join('\n').trimEnd()
}

/** A list to tick off, for a file or an agent. @param {import('./index.js').Finding[]} findings */
export function markdown(findings) {
  const out = ['# Left to finish', '']
  for (const [id, kind] of Object.entries(KINDS)) {
    const these = findings.filter((f) => f.id === id)
    if (!these.length) continue
    out.push(`## ${kind.title}`, '', kind.next, '', ...these.map((f) => `- [ ] ${f.what} (\`${f.file}:${f.line}\`)`), '')
  }
  return out.join('\n')
}
