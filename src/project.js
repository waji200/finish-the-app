import { text, walk } from './code.js'

/** @typedef {import('./code.js').Node} Node */
/** @typedef {(id: string, file: string, line: number, what: string) => void} Add */

const lineOf = (/** @type {string} */ t, /** @type {number} */ index) => t.slice(0, index).split('\n').length

const NOTES = /\bin a real(-world)? (app|application|project|implementation|scenario)\b|\bin production,? (you|this|we|it)('d| would| should| will)\b|\bsimulat(e|ed|es|ing) (an? |the )?(api|network|request|server|backend|call|delay|loading|upload|payment|success)|\breplace (this |it )?with (your|real|actual|the real)\b|\bmock (api|data|implementation|response|function|user)\b|\bplaceholder (implementation|function|logic|data|until|for (the |a )?(real|actual|now|future))\b|\b(implement|add|connect|integrate) .{0,30}\b(here|later)\b|\b(TODO|FIXME)\b/i

/** What the one who wrote it left for later. @param {Node} ast @param {(id: string, line: number, what: string) => void} add */
export function notes(ast, add) {
  for (const c of ast.comments ?? []) {
    for (const [i, l] of c.value.split('\n').entries()) {
      if (NOTES.test(l)) add('left-for-later', c.loc.start.line + i, `"${l.replace(/^[\s*/]+|[\s*]+$/g, '').slice(0, 90)}"`)
    }
  }
}

const PLACEHOLDER = /lorem ipsum|\bjohn doe\b|\bjane (doe|smith)\b|\bacme (inc|corp)|\+1 \(?555\)?|\b123 main st/i
const PICTURE = /(^|\/)placeholder(-\w+)?\.(svg|png|jpe?g)|via\.placeholder\.com|placehold\.co|picsum\.photos|dummyimage\.com/i

/** @param {Node} ast @param {(id: string, line: number, what: string) => void} add */
export function leftovers(ast, add) {
  walk(ast, (n, parents) => {
    const line = n.loc?.start.line
    const t = n.type === 'JSXText' ? n.value : text(n)
    if (t === null || n.type === 'JSXExpressionContainer') return
    const holder = parents.at(-1)
    const inPlaceholder = parents.some((p) => p.type === 'JSXAttribute' && /placeholder/i.test(p.name.name))
    const m = !inPlaceholder && PLACEHOLDER.exec(t)
    if (m) add('filler', line, `"${m[0]}" is still there`)
    // {user.avatar || '/placeholder.svg'} is what it's for
    if (PICTURE.test(t) && holder?.type !== 'LogicalExpression') add('filler', line, `a placeholder picture, ${t.slice(0, 60)}`)
    if (/^https?:\/\/(localhost|127\.0\.0\.1)\b/.test(t) && n.type !== 'JSXText') {
      if (holder?.type === 'LogicalExpression' || holder?.type === 'ConditionalExpression') return
      if (holder?.type === 'CallExpression' && holder.callee.property?.name === 'default') return
      add('localhost', line, `${t.slice(0, 60)} only exists on your computer`)
    }
  })
}

/** @type {[RegExp, string][]} */
const SECRETS = [
  [/\bsk_live_[A-Za-z0-9]{16,}/, 'a live Stripe secret key'],
  [/\brk_live_[A-Za-z0-9]{16,}/, 'a live Stripe key'],
  [/\bwhsec_[A-Za-z0-9]{24,}/, 'a Stripe webhook secret'],
  [/\bsb_secret_[A-Za-z0-9_-]{16,}/, 'a Supabase secret key'],
  [/\bsk-ant-[A-Za-z0-9_-]{20,}/, 'an Anthropic key'],
  [/\bsk-(proj-)?[A-Za-z0-9_-]{32,}/, 'an OpenAI key'],
  [/\bAKIA[0-9A-Z]{16}\b/, 'an AWS key'],
  [/\bgh[pousr]_[A-Za-z0-9]{36}\b/, 'a GitHub token'],
  [/\bre_[A-Za-z0-9]{8}_[A-Za-z0-9]{20,}/, 'a Resend key'],
  [/-----BEGIN (RSA |EC )?PRIVATE KEY-----/, 'a private key'],
]

/** Says which kind of key it is and never the key. @param {string} file @param {string} source @param {boolean} committed @param {Add} add */
export function secrets(file, source, committed, add) {
  const where = committed ? 'in git. Make a new one, because the old one stays in the history' : 'in a file'
  for (const [pattern, what] of SECRETS) {
    const m = pattern.exec(source)
    if (m && !/x{6}|your|example|\.\.\./i.test(m[0])) add('secret', file, lineOf(source, m.index), `${what} is ${where}`)
  }
  for (const m of source.matchAll(/\beyJ[A-Za-z0-9_-]+\.(eyJ[A-Za-z0-9_-]+)\.[A-Za-z0-9_-]+/g)) {
    try {
      if (JSON.parse(Buffer.from(m[1], 'base64url').toString()).role === 'service_role') add('secret', file, lineOf(source, m.index), `a Supabase service role key, which gets around every access rule, is ${where}`)
    } catch { /* not a key */ }
  }
}

/** @param {{ files: string[], read: (f: string) => string, asts: { file: string, ast: Node, source: string }[], known: { list: string[] } | null, committed: Set<string> | null }} p @param {Add} add */
export function project({ files, read, asts, known, committed }, add) {
  const has = (/** @type {RegExp} */ r) => files.some((f) => r.test(f))
  const uses = (/** @type {RegExp} */ r) => asts.find((a) => r.test(a.source))
  const first = (/** @type {RegExp} */ r) => { const a = uses(r); return a ? { file: a.file, line: lineOf(a.source, a.source.search(r)) } : null }
  const next = has(/^next\.config\./) || has(/^(src\/)?app\/layout\./)
  const pkg = read('package.json')

  for (const f of files.filter((x) => /(^|\/)next\.config\.[cm]?[jt]s$/.test(x))) {
    for (const m of read(f).matchAll(/ignore(BuildErrors|DuringBuilds)\s*:\s*true/g)) add('quiet', f, lineOf(read(f), m.index), `${m[0].replace(/\s/g, ' ')}: the build says it's fine whatever happens`)
  }
  for (const f of files.filter((x) => /(^|\/)tsconfig(\.app)?\.json$/.test(x))) {
    const m = /"strict"\s*:\s*false/.exec(read(f))
    if (m) add('quiet', f, lineOf(read(f), m.index), 'strict is off, so TypeScript misses what can be null or undefined')
  }
  for (const { file, source } of asts) { const m = /@ts-nocheck/.exec(source); if (m && !/\.gen\./.test(file)) add('quiet', file, lineOf(source, m.index), '@ts-nocheck: nothing in this file is checked') }

  const locks = files.filter((f) => /^(package-lock\.json|yarn\.lock|pnpm-lock\.yaml|bun\.lockb?)$/.test(f))
  if (pkg && !locks.length) add('versions', 'package.json', 1, 'no lock file, so the next install can give you other versions')
  if (locks.length > 1) add('versions', locks[1], 1, `${locks.join(' and ')} can disagree. Keep the one you use`)

  for (const f of files.filter((x) => /(^|\/)\.env(\.(local|production|development))?$/.test(x) && committed?.has(x))) {
    for (const [i, l] of read(f).split('\n').entries()) {
      const m = /^\s*(?:export\s+)?([A-Z][A-Z0-9_]*)\s*=\s*["']?([^"'\s#]+)/.exec(l)
      if (m && !/^(VITE_|NEXT_PUBLIC_|PUBLIC_|EXPO_PUBLIC_|REACT_APP_|NODE_ENV|PORT)/.test(m[1])) add('secret', f, i + 1, `${m[1]} is in git with its value. Take ${f} out of git and make a new one`)
    }
  }

  // Only for apps with accounts, payments and pages of their own.
  const login = first(/\bsignInWithPassword\s*\(/)
  if (login && !uses(/\b(resetPasswordForEmail|signInWithOtp)\s*\(/)) add('locked-out', login.file, login.line, 'people log in with a password and there is no way to get a new one')
  const pay = first(/\bcheckout\.sessions\.create\s*\(/)
  if (pay && !uses(/\bconstructEvent(Async)?\s*\(/)) add('unheard', pay.file, pay.line, 'Stripe takes the money, and nothing in the app listens for it. It needs a webhook')
  const sign = first(/\b(signUp|signInWithOAuth)\s*\(/)
  if (sign && !(known?.list.some((r) => /privacy/i.test(r))) && !uses(/privacy[-_ ]?policy/i)) add('unsaid', sign.file, sign.line, 'people make an account and there is no privacy page. Google wants its address when you set up signing in with them')

  if (next && has(/^(src\/)?app\//) && !has(/^(src\/)?app\/(.*\/)?(global-)?error\.[jt]sx?$/)) add('no-net', 'app', 1, 'no error.tsx, so when a page breaks people get a bare error message')
  if (!next && asts.some((a) => /\.[jt]sx$/.test(a.file)) && /"react-dom"/.test(pkg) && !uses(/componentDidCatch|getDerivedStateFromError|ErrorBoundary|errorElement|errorComponent/)) add('no-net', 'src', 1, 'no error boundary, so when one component breaks the whole page goes white')
  if (!next && known && uses(/<Route\b/) && !uses(/path=["']\*["']/)) add('no-net', first(/<Route\b/)?.file ?? 'src', first(/<Route\b/)?.line ?? 1, 'no page for a wrong address')

  for (const f of ['index.html']) {
    const html = read(f)
    const m = /<title>\s*(Vite \+ \w+(?: \+ TS)?|Vite App|React App|Lovable App|My App|[\w-]*lovable[\w -]*|Document|\{\{.*?)\s*<\/title>/i.exec(html)
    if (m) add('generated', f, lineOf(html, m.index), `the title is still "${m[1]}"`)
    const d = /content="([^"]*(Lovable Generated|lovable\.dev|Web site created using)[^"]*)"/i.exec(html)
    if (d) add('generated', f, lineOf(html, d.index), `"${d[1].slice(0, 60)}" shows up when someone shares your link`)
  }
  for (const { file, ast } of asts.filter((a) => /(^|\/)layout\.[jt]sx?$/.test(a.file))) {
    walk(ast, (n) => {
      if (n.type !== 'ObjectProperty' || !/^(title|description|default|generator)$/.test(n.key.name ?? '')) return
      const t = text(n.value)
      if (t && /^(create next app|generated by create next app|v0 app|created with v0|my app|v0\.(dev|app))$/i.test(t.trim())) add('generated', file, n.loc.start.line, `the ${n.key.name === 'default' ? 'title' : n.key.name} is still "${t}"`)
    })
  }
  const readme = files.find((f) => /^readme\.md$/i.test(f))
  const said = readme ? read(readme) : ''
  if (readme && /welcome to your lovable project|bootstrapped with \[?`?create-next-app|this template provides a minimal setup|\[!\[Open in Bolt/i.test(said)) add('generated', readme, 1, 'the README is the one that came with the template')
}
