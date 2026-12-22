import { parse } from './code.js'
import { dead, fake } from './dead.js'
import { isCode, isKit, isPretend, list, read as readFile } from './files.js'
import { exists, goings, routes } from './links.js'
import { leftovers, notes, project, secrets } from './project.js'

/** @typedef {{ id: string, group: Group, file: string, line: number, what: string }} Finding */
/** @typedef {'does nothing yet' | 'goes wrong quietly' | 'still looks generated'} Group */

/** @type {Record<string, { group: Group, title: string, next: string }>} */
export const KINDS = {
  'dead-button': { group: 'does nothing yet', title: 'Buttons that do nothing', next: 'Give it what it promises, or take it out until it can.' },
  'dead-form': { group: 'does nothing yet', title: 'Forms that go nowhere', next: 'Save what people type, and tell them that it worked.' },
  'nowhere': { group: 'does nothing yet', title: 'Links to pages that don\'t exist', next: 'Make the page, or take the link out.' },
  'fake-wait': { group: 'does nothing yet', title: 'Waiting for nothing', next: 'Put the real request where the wait is, with what to show when it fails.' },
  'fake-data': { group: 'does nothing yet', title: 'Made-up data', next: 'Read it from the database, and design what an empty list looks like.' },
  'left-for-later': { group: 'does nothing yet', title: 'Notes that say it isn\'t done', next: 'Do it, or write down why it can wait.' },
  'secret': { group: 'goes wrong quietly', title: 'Secrets where people can read them', next: 'Make a new key first, then take the old one out.' },
  'silent-error': { group: 'goes wrong quietly', title: 'Errors that nobody sees', next: 'Say what went wrong next to the thing they clicked.' },
  'localhost': { group: 'goes wrong quietly', title: 'Addresses that only work for you', next: 'Read it from the environment.' },
  'locked-out': { group: 'goes wrong quietly', title: 'No way back in', next: 'Add "forgot password", and try it with a real mail.' },
  'unheard': { group: 'goes wrong quietly', title: 'Payments that nobody hears about', next: 'Give people what they paid for from the webhook, not from the success page.' },
  'no-net': { group: 'goes wrong quietly', title: 'Nothing for when it breaks', next: 'Add a page that says so and offers a way on.' },
  'quiet': { group: 'goes wrong quietly', title: 'Warnings that are switched off', next: 'Switch them on and fix what comes up.' },
  'versions': { group: 'goes wrong quietly', title: 'Versions that can change by themselves', next: 'Keep one lock file, in git.' },
  'generated': { group: 'still looks generated', title: 'Left over from the template', next: 'Put your own name on it.' },
  'filler': { group: 'still looks generated', title: 'Filler', next: 'Put the real thing there.' },
  'unsaid': { group: 'still looks generated', title: 'Pages people look for', next: 'Write it for what your app really keeps.' },
}

/** @param {string} root @param {{ file: string, ast: any }[]} asts @param {string[]} files @param {{ list: string[], tests: RegExp[] } | null} known */
function nowhere(root, asts, files, known) {
  /** @type {{ file: string, line: number, what: string }[]} */
  const out = []
  const everything = () => (all ??= files.filter((f) => /\.([cm]?[jt]sx?|mdx?|html)$/.test(f)).map((f) => readFile(root, f)).join('\n'))
  /** @type {string | undefined} */
  let all
  for (const { file, ast } of asts) {
    for (const { to, line } of goings(ast, file)) {
      if (to === '#' || to === '') { out.push({ file, line, what: `a link that goes to "${to}"` }); continue }
      if (/^\/?#./.test(to)) {
        const id = to.replace(/^\/?#/, '')
        // id={`step-${n}`} can be any of them
        const start = /^(.*?[-_])[^-_]*$/.exec(id)?.[1]
        if (start && everything().includes(`\`${start}\${`)) continue
        if (!id.includes('*') && !new RegExp(`id=(\\{\\s*)?["'\`]${id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}["'\`]|["'\`]${id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}["'\`]`).test(everything())) out.push({ file, line, what: `${to} is nowhere on the page` })
        continue
      }
      if (!to.startsWith('/') || to.startsWith('//') || !known) continue
      if (!exists(to, known)) out.push({ file, line, what: `there is no ${to.replaceAll('*', '...')}` })
    }
  }
  return out
}

/** Look through a project. It reads files and changes nothing. @param {string} root @returns {{ findings: Finding[], files: number, routes: number | null }} */
export function finish(root) {
  const { all: files, committed } = list(root)
  const read = (/** @type {string} */ f) => readFile(root, f)
  const code = files.filter((f) => isCode(f) && !isPretend(f))
  const asts = code.map((file) => { const source = read(file); return { file, source, ast: parse(source, file) } }).filter((a) => a.ast)
  /** @type {Finding[]} */
  const findings = []
  const seen = new Set()
  const fine = (/** @type {string} */ file, /** @type {number} */ line) => { const l = read(file).split('\n'); return /finish-ok/.test(l[line - 1] ?? '') || /finish-ok/.test(l[line - 2] ?? '') }
  const add = (/** @type {string} */ id, /** @type {string} */ file, /** @type {number} */ line, /** @type {string} */ what) => {
    const key = `${id} ${file} ${line} ${what}`
    if (seen.has(key) || fine(file, line)) return
    seen.add(key)
    findings.push({ id, group: KINDS[id].group, file, line, what })
  }
  for (const { file, ast } of asts) {
    const here = (/** @type {string} */ id, /** @type {number} */ line, /** @type {string} */ what) => add(id, file, line, what)
    notes(ast, here)
    if (isKit(file)) continue
    dead(ast, here)
    fake(ast, here, { ui: /x$/.test(file) })
    leftovers(ast, here)
  }
  const known = routes(files, asts, read)
  for (const n of nowhere(root, asts.filter((a) => !isKit(a.file)), files, known)) add('nowhere', n.file, n.line, n.what)
  for (const f of files) if (/\.([cm]?[jt]sx?|json|env|ya?ml|toml|py|sql|md|html|txt|sh)$|(^|\/)\.env/.test(f) && !/(^|\/)(package-lock\.json|.*\.min\.js)$|\.env\.(example|sample|template)$/.test(f)) secrets(f, read(f), Boolean(committed?.has(f)), add)
  project({ files, read, asts, known, committed }, add)
  const order = Object.keys(KINDS)
  findings.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id) || (a.file < b.file ? -1 : a.file > b.file ? 1 : a.line - b.line))
  return { findings, files: files.length, routes: known?.list.length ?? null }
}
