import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

const SKIP = new Set(['node_modules', '.git', '.next', 'dist', 'build', 'out', 'coverage', '.vercel', '.turbo', '.svelte-kit', '.cache', 'vendor'])

/** Everything in the project, the way git sees it: without what .gitignore leaves out. @param {string} root @returns {{ all: string[], committed: Set<string> | null }} */
export function list(root) {
  const git = (/** @type {string[]} */ args) => execFileSync('git', ['-C', root, 'ls-files', '-z', ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 28 }).split('\0').filter(Boolean)
  const ours = (/** @type {string} */ f) => !f.split('/').some((p) => SKIP.has(p))
  try {
    const committed = git([])
    const all = [...new Set([...committed, ...git(['--others', '--exclude-standard'])])].filter(ours).filter((f) => { try { return statSync(join(root, f)).isFile() } catch { return false } })
    if (all.length) return { all: all.sort(), committed: new Set(committed) }
  } catch { /* not a git project */ }
  /** @type {string[]} */
  const all = []
  const walk = (/** @type {string} */ dir) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      if (SKIP.has(e.name)) continue
      const path = join(dir, e.name)
      if (e.isDirectory()) walk(path)
      else if (e.isFile()) all.push(relative(root, path).split(sep).join('/'))
    }
  }
  walk(root)
  return { all: all.sort(), committed: null }
}

/** @param {string} root @param {string} file */
export function read(root, file) {
  try {
    const path = join(root, file)
    return statSync(path).size > 2_000_000 ? '' : readFileSync(path, 'utf8')
  } catch { return '' }
}

export const isCode = (/** @type {string} */ f) => /\.[cm]?[jt]sx?$/.test(f) && !/\.d\.ts$/.test(f)
/** Tests, stories and seeds are allowed to pretend. */
export const isPretend = (/** @type {string} */ f) => /(^|\/)(__tests__|__mocks__|tests?|e2e|cypress|stories|mocks|fixtures|scripts|seeds?|examples?)\//.test(f) || /\.(test|spec|stories|cy)\.[cm]?[jt]sx?$/.test(f) || /(^|\/)(seed|setup|migrate|playwright\.config|vitest\.config|jest\.config)\.[cm]?[jt]s$/.test(f)
/** Generated building blocks like shadcn/ui, where a button without a handler is the point. */
export const isKit = (/** @type {string} */ f) => /(^|\/)components\/ui\//.test(f)
