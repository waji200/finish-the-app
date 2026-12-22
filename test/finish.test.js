import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { finish } from '../src/index.js'
import { markdown, report } from '../src/report.js'

const here = (/** @type {string} */ p) => fileURLToPath(new URL(p, import.meta.url))
const short = (/** @type {import('../src/index.js').Finding[]} */ f) => f.map((x) => `${x.id} ${x.file.split('/').at(-1)}:${x.line}`)

/** @param {Record<string, string>} files @param {{ git?: boolean }} [options] */
function app(files, { git = false } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'finish-'))
  for (const [name, text] of Object.entries(files)) { mkdirSync(dirname(join(root, name)), { recursive: true }); writeFileSync(join(root, name), text) }
  if (git) { execFileSync('git', ['-C', root, 'init', '-q']); execFileSync('git', ['-C', root, 'add', '-Af']) }
  const result = finish(root)
  rmSync(root, { recursive: true, force: true })
  return result.findings
}
const jsx = (/** @type {string} */ body) => app({ 'src/a.tsx': `export default function A() { return <>${body}</> }` }).map((f) => f.what)

test('finds what a shop from an app builder only pretends to do', () => {
  assert.deepEqual(short(finish(here('./shop')).findings), [
    'dead-button Home.tsx:28', 'dead-button Home.tsx:33', 'dead-button Home.tsx:34',
    'dead-form Checkout.tsx:19',
    'nowhere Home.tsx:19', 'nowhere Home.tsx:20', 'nowhere Home.tsx:29', 'nowhere Home.tsx:36',
    'fake-wait Checkout.tsx:8', 'fake-data Home.tsx:5', 'left-for-later Checkout.tsx:7',
    'silent-error Checkout.tsx:14', 'localhost Checkout.tsx:13', 'locked-out Account.tsx:5',
    'no-net src:1', 'no-net App.tsx:10', 'quiet tsconfig.json:1', 'versions package.json:1',
    'generated README.md:1', 'generated index.html:5', 'filler Home.tsx:26', 'unsaid Account.tsx:6'])
})

test('knows the pages of a Next.js app', () => {
  const { findings, routes } = finish(here('./next'))
  assert.equal(routes, 4)
  assert.deepEqual(findings.map((f) => f.what).slice(0, 2), ['there is no /team/...', 'there is no /pricing'])
  assert.deepEqual(short(findings).slice(2), ['no-net app:1', 'quiet next.config.mjs:1', 'versions yarn.lock:1', 'generated layout.tsx:1'])
})

test('leaves buttons alone that get their click from somewhere else', () => {
  assert.deepEqual(jsx(`
    <DialogTrigger asChild><Button>Open</Button></DialogTrigger>
    <Link href="https://x.y"><Button>Go</Button></Link>
    <form action={save}><button>Save</button></form>
    <Button {...props}>More</Button>
    <Button render={<a href="https://x.y" />}>Out</Button>
    <button popovertarget="menu" popoverTarget="menu">Menu</button>
    <button onClick={() => void copy()}>Copy</button>
    <button onClick={(e) => { e.preventDefault(); save() }}>Keep</button>
    <Button disabled>Later</Button>
    <Card footer={<Button>Given to someone else</Button>} />`), [])
  assert.deepEqual(jsx('<button type="button"><Phone /></button><button onClick={() => {}}>Ring</button>'), [
    'the button with <Phone> does nothing when you click it', '"Ring" has a click handler that does nothing'])
})

test('tells a retry from a made-up wait', () => {
  const wait = 'await new Promise((r) => setTimeout(r, 1000))'
  assert.deepEqual(app({ 'a.ts': `async function f() { for (;;) { ${wait} } }\nasync function g() { if (retries < 3) { ${wait} } }\nasync function h() { ${wait} }` }).map((f) => f.line), [3])
})

test('keeps quiet about tests, seeds and the kit', () => {
  const text = 'const mockUsers = [{ id: 1 }]\n// TODO: later\nexport default () => <button>x</button>'
  assert.deepEqual(app({ 'src/a.test.tsx': text, 'src/__tests__/b.tsx': text, 'prisma/seed.ts': 'const mockUsers = [1]', 'src/components/ui/button.tsx': 'export default () => <button>x</button>' }), [])
})

test('finish-ok is the last word', () => {
  assert.deepEqual(app({ 'src/a.tsx': 'export const A = () => (\n  // finish-ok: the picture is part of the joke\n  <button>Do not press</button>\n)' }), [])
})

test('finds secrets in git, says which kind, and never prints them', () => {
  const role = (/** @type {string} */ r) => `eyJhbGciOiJIUzI1NiJ9.${Buffer.from(JSON.stringify({ role: r })).toString('base64url')}.c2lnbmF0dXJl`
  const stripe = ['sk', 'live', 'a1b2c3d4e5f6a7b8c9d0'].join('_')
  const findings = app({
    'src/admin.ts': `const a = '${role('service_role')}'\nconst b = '${role('anon')}'`,
    '.env': 'VITE_SUPABASE_URL=https://a.b\nRESEND_KEY=abc123\nEMPTY=\n',
    'src/pay.ts': `export const key = '${stripe}'`,
    '.env.example': 'STRIPE_KEY=sk_live_your_key_here_please',
  }, { git: true })
  assert.deepEqual(short(findings), ['secret .env:2', 'secret admin.ts:1', 'secret pay.ts:1'])
  assert.doesNotMatch(JSON.stringify(findings), /a1b2c3|abc123|eyJ/)
})

test('says nothing about links when it can\'t find the pages', () => {
  assert.deepEqual(app({ 'src/a.tsx': 'export default () => <Link to="/somewhere">x</Link>' }), [])
})

test('knows the pages of TanStack Router and of routes in an object', () => {
  const link = (/** @type {string} */ to) => `export const L = () => <Link to="${to}">x</Link>`
  const list = (/** @type {Record<string, string>} */ files) => app(files).filter((f) => f.id === 'nowhere').map((f) => f.what)
  assert.deepEqual(list({ 'src/routes/x.tsx': `createFileRoute('/(auth)/sign-in')({})\ncreateFileRoute('/_app/users/$id')({})\n${link('/sign-in')}`, 'src/b.tsx': link('/users/4'), 'src/c.tsx': link('/nope') }), ['there is no /nope'])
  assert.deepEqual(list({ 'src/r.tsx': `createBrowserRouter([{ path: '/', element: <A />, children: [{ path: 'team', element: <A /> }] }])\n${link('/team')}`, 'src/c.tsx': link('/teams') }), ['there is no /teams'])
})

test('reports and exits the way it says', () => {
  const cli = here('../src/cli.js')
  const run = (/** @type {string[]} */ ...args) => spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8' })
  assert.equal(run(here('./shop')).status, 0)
  assert.equal(run(here('./shop'), '--check').status, 1)
  assert.equal(run('/nowhere/at/all').status, 2)
  assert.match(run(here('./shop')).stdout, /11 do nothing yet[\s\S]*7 go wrong quietly[\s\S]*4 still look generated/)
  assert.match(markdown(finish(here('./shop')).findings), /- \[ \] "Load more" does nothing when you click it \(`src\/pages\/Home\.tsx:34`\)/)
  assert.match(report({ findings: [], files: 0, routes: 1 }), /Nothing left over/)
})
