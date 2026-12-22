import { attribute, tagName, text, walk } from './code.js'

/** @typedef {import('./code.js').Node} Node */
/** @typedef {{ to: string, line: number, file: string }} Going */

/** Everywhere this file sends people. @param {Node} ast @param {string} file @returns {Going[]} */
export function goings(ast, file) {
  /** @type {Going[]} */
  const out = []
  const put = (/** @type {string | null} */ to, /** @type {Node} */ at) => { if (to !== null) out.push({ to, line: at.loc.start.line, file }) }
  walk(ast, (n) => {
    if (n.type === 'JSXOpeningElement') {
      const tag = tagName(n.name)
      if (tag === 'a' || /Link$/.test(tag) || tag === 'Navigate') {
        const own = attribute(n, 'onClick')
        const value = text((attribute(n, 'href') ?? attribute(n, 'to'))?.value)
        if (value !== null && !(own && /^#?$/.test(value))) put(value, n)
      }
    }
    if (n.type === 'CallExpression') {
      const { callee } = n
      const name = callee.name ?? ''
      const method = callee.type === 'MemberExpression' && /router|navigation/i.test(callee.object.name ?? '') ? callee.property.name : ''
      if (/^(navigate|redirect|permanentRedirect)$/.test(name) || /^(push|replace)$/.test(method)) {
        const to = text(n.arguments[0])
        if (to?.startsWith('/')) put(to, n)
      }
    }
    // const links = [{ label: 'Pricing', href: '/pricing' }]
    if (n.type === 'ObjectProperty' && /^(href|to|url|link|path)$/.test(n.key.name ?? '') && /^(href|to)$/.test(n.key.name ?? '')) {
      const to = text(n.value)
      if (to !== null && /^(\/|#)/.test(to)) put(to, n)
    }
  })
  return out
}

/** Turns "/blog/[slug]", "/blog/:slug" and "/blog/$slug" into something to compare with. @param {string} route */
function pattern(route) {
  const parts = route.split('/').filter(Boolean)
  let out = '^'
  for (const p of parts) {
    if (/^\[\[\.\.\./.test(p)) out += '(/.*)?'
    else if (/^\[\.\.\./.test(p) || p === '*' || p === '$') out += '(/.*)'
    else if (/^\[.*\]$/.test(p) || /^:/.test(p) || /^\$/.test(p)) out += p.endsWith('?') ? '(/[^/]+)?' : '/[^/]+'
    else out += `/${p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`
  }
  return new RegExp(`${out}/?$`)
}

/**
 * The pages that exist. Null when we can't tell, so that nothing is said about links.
 * @param {string[]} files @param {{ file: string, ast: Node }[]} asts @param {(file: string) => string} read
 */
export function routes(files, asts, read) {
  /** @type {string[]} */
  const found = []
  for (const f of files) {
    const app = /^(?:src\/)?app\/(?:(.*)\/)?(?:page|route)\.[cm]?[jt]sx?$/.exec(f) ?? /^(?:src\/)?app\/(?:(.*)\/)?page\.mdx?$/.exec(f)
    if (app) { if (!/(^|\/)(@|\(\.)/.test(app[1] ?? '')) found.push(`/${(app[1] ?? '').split('/').filter((p) => p && !/^\(.*\)$/.test(p)).join('/')}`); continue }
    const meta = /^(?:src\/)?app\/(?:(.*)\/)?(sitemap|robots|manifest|opengraph-image|icon|favicon)\.\w+$/.exec(f)
    if (meta) found.push(`/${meta[2] === 'sitemap' ? 'sitemap.xml' : meta[2] === 'robots' ? 'robots.txt' : meta[2]}`)
    const pages = /^(?:src\/)?pages\/(.*)\.(?:[cm]?[jt]sx?|mdx?)$/.exec(f)
    if (pages && files.some((x) => /^next\.config\./.test(x))) found.push(`/${pages[1].replace(/(^|\/)index$/, '')}`)
  }
  const next = found.length > 0
  let router = false
  for (const { ast } of asts) {
    /** Paths inside a <Route> or `children` belong to the one around it. @param {Node} n @param {string} base */
    const visit = (n, base) => {
      if (!n || typeof n !== 'object') return
      if (Array.isArray(n)) { for (const x of n) visit(x, base); return }
      let here = base
      if (n.type === 'JSXElement' && /Route$/.test(tagName(n.openingElement.name))) {
        const p = text(attribute(n.openingElement, 'path')?.value)
        if (p !== null) { router = true; here = join(base, p); found.push(here) }
        else if (attribute(n.openingElement, 'index')) found.push(base || '/')
      }
      if (n.type === 'ObjectExpression') {
        const get = (/** @type {string} */ k) => n.properties.find((/** @type {Node} */ p) => p.key?.name === k)?.value
        if (get('element') || get('Component') || get('children') || get('lazy')) {
          const p = text(get('path'))
          if (p !== null) { router = true; here = join(base, p); found.push(here) }
        }
      }
      if (n.type === 'CallExpression' && /^create(Lazy)?FileRoute$/.test(n.callee.name ?? '')) {
        const p = text(n.arguments[0])
        if (p !== null) { router = true; found.push(p.split('/').filter((x) => !/^_|^\(.*\)$/.test(x)).map((x) => x.replace(/_$/, '')).join('/') || '/') }
      }
      for (const key in n) if (!['loc', 'leadingComments', 'trailingComments', 'innerComments', 'extra', 'errors', 'comments'].includes(key) && n[key] && typeof n[key] === 'object') visit(n[key], here)
    }
    visit(ast.program, '')
  }
  if (!found.length || (!next && !router)) return null
  for (const f of files) if (/^public\//.test(f)) found.push(f.slice('public'.length))
  // Rewrites and redirects in the config go somewhere we can't follow, but what they start from exists.
  for (const f of files.filter((x) => /^(next\.config\.[cm]?[jt]s|vercel\.json|public\/_redirects)$/.test(x))) for (const m of read(f).matchAll(/["']?source["']?\s*:\s*["'`]([^"'`]+)/g)) found.push(m[1].replace(/:(\w+)\*/g, '[...$1]').replace(/\/\(.*$/, '/[...rest]'))
  const own = found.filter((r) => !/^\*?$/.test(r.replaceAll('/', ''))).concat('/')
  const locale = own.some((r) => /^\/\[(locale|lang|lng)\]/.test(r))
  return { list: [...new Set(own)], tests: own.flatMap((r) => [pattern(r), ...(locale ? [pattern(r.replace(/^\/\[(locale|lang|lng)\]/, '') || '/')] : [])]) }
}
const join = (/** @type {string} */ base, /** @type {string} */ p) => (p.startsWith('/') ? p : `${base.replace(/\/\*?$/, '')}/${p}`).replace(/\/+/g, '/')

/** @param {string} to @param {{ tests: RegExp[] }} known */
export function exists(to, known) {
  const path = to.replace(/[?#].*$/, '')
  if (path === '' || path === '/') return true
  // The unknown part of a template could be anything, slashes included.
  if (path.includes('*')) {
    const parts = path.split('/').filter(Boolean)
    if (parts[0]?.includes('*')) return true
    const sure = `/${parts.slice(0, parts.findIndex((p) => p.includes('*'))).join('/')}`
    return known.tests.some((t) => t.test(path.replaceAll('*', 'x')) || t.source.replace(/\\/g, '').startsWith(`^${sure}/`) || t.source.replace(/\\/g, '').startsWith(`^${sure}(`))
  }
  return known.tests.some((t) => t.test(path))
}
