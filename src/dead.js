import { attribute, label, tagName, text, walk } from './code.js'

/** @typedef {import('./code.js').Node} Node */
/** @typedef {(id: string, line: number, what: string) => void} Add */

const SOON = /coming soon|not (yet )?implemented|todo|under construction|not available yet|will be available/i
const calls = (/** @type {Node} */ n) => (n.type === 'AwaitExpression' ? n.argument : n)

/** Does this statement do something, or does it only talk? @param {Node} node @returns {'nothing' | 'soon' | 'something'} */
function does(node) {
  if (!node) return 'nothing'
  if (node.type === 'ExpressionStatement') return does(node.expression)
  if (node.type === 'EmptyStatement') return 'nothing'
  if (node.type === 'BlockStatement') {
    const all = node.body.map(does)
    return all.every((/** @type {string} */ d) => d === 'nothing') ? 'nothing' : all.includes('something') ? 'something' : 'soon'
  }
  if (node.type === 'UnaryExpression' && node.operator === 'void') return /Literal$/.test(node.argument.type) ? 'nothing' : does(node.argument)
  if (node.type === 'Identifier' && node.name === 'undefined') return 'nothing'
  const call = calls(node)
  if (call?.type !== 'CallExpression') return 'something'
  const { callee } = call
  if (callee.type === 'MemberExpression' && callee.object.name === 'console') return 'nothing'
  // Cancelling the event is not doing something by itself.
  if (callee.type === 'MemberExpression' && ['preventDefault', 'stopPropagation'].includes(callee.property.name)) return 'nothing'
  const name = callee.name ?? (callee.type === 'MemberExpression' ? callee.object.name : '')
  if (/^(alert|toast|notify|message|enqueueSnackbar|showToast)$/.test(name ?? '')) {
    let soon = false
    walk(call, (n) => { const t = text(n); if (t && SOON.test(t)) soon = true; if (n.type === 'TemplateElement' && SOON.test(n.value.raw)) soon = true })
    return soon ? 'soon' : 'something'
  }
  return 'something'
}

/** @param {Node} value @param {Map<string, Node>} functions */
function handler(value, functions) {
  let fn = value?.type === 'JSXExpressionContainer' ? value.expression : value
  if (fn?.type === 'Identifier') {
    if (fn.name === 'undefined') return 'nothing'
    if (fn.name === 'noop') return 'nothing'
    fn = functions.get(fn.name)
    if (!fn) return 'something'
  }
  if (!fn || !/Function/.test(fn.type)) return fn?.type === 'NullLiteral' ? 'nothing' : 'something'
  return does(fn.body)
}

/** Every function in the file that has a name. @param {Node} ast */
function named(ast) {
  /** @type {Map<string, Node>} */
  const out = new Map()
  walk(ast, (n) => {
    if (n.type === 'FunctionDeclaration' && n.id) out.set(n.id.name, n)
    if (n.type === 'VariableDeclarator' && n.id.type === 'Identifier' && n.init) {
      const f = n.init.type === 'CallExpression' && /^(useCallback|useMemo)$/.test(n.init.callee.name ?? n.init.callee.property?.name ?? '') ? n.init.arguments[0] : n.init
      if (/Function/.test(f?.type ?? '')) out.set(n.id.name, f)
    }
  })
  return out
}

const HOLDS = /(Trigger|Close|Link|Slot|Item|Action|Cancel|Upload|Dropzone|Popover|Tooltip|Menu|Button|Copy)$/

/** Buttons and forms that do nothing. @param {Node} ast @param {Add} add */
export function dead(ast, add) {
  const functions = named(ast)
  walk(ast, (node, parents) => {
    if (node.type !== 'JSXElement') return
    const open = node.openingElement
    const tag = tagName(open.name)
    const line = open.loc.start.line
    if (open.attributes.some((/** @type {Node} */ a) => a.type === 'JSXSpreadAttribute')) return
    const elements = parents.filter((p) => p.type === 'JSXElement')

    if (tag === 'button' || tag === 'Button') {
      const icon = node.children.find((/** @type {Node} */ c) => c.type === 'JSXElement')
      const says = label(node) ? `"${label(node)}"` : icon ? `the button with <${tagName(icon.openingElement.name)}>` : 'a button without text'
      const onClick = attribute(open, 'onClick') ?? attribute(open, 'onPress')
      if (onClick) {
        const d = handler(onClick.value, functions)
        if (d === 'nothing') add('dead-button', line, `${says} has a click handler that does nothing`)
        if (d === 'soon') add('dead-button', line, `${says} only says that it's coming soon`)
        return
      }
      const other = open.attributes.some((/** @type {Node} */ a) => /^(on[A-Z]\w*|asChild|as|href|to|form|formAction|popoverTarget|commandfor|commandFor|component|render|ref|disabled|data-\w+)$/.test(a.name.name ?? ''))
      if (other) return
      const type = text(attribute(open, 'type')?.value)
      const inForm = elements.some((p) => /form$/i.test(tagName(p.openingElement.name)))
      if (type === 'submit' || type === 'reset' || (inForm && type !== 'button')) return
      // In a Trigger or a Link the click belongs to what is around it. So it does when a parent takes clicks itself.
      const near = elements.slice(-3)
      if (near.some((p) => HOLDS.test(tagName(p.openingElement.name)) || /^(a|label|summary)$/.test(tagName(p.openingElement.name)) || attribute(p.openingElement, 'onClick'))) return
      if (parents.some((p) => p.type === 'JSXAttribute')) return
      add('dead-button', line, `${says} does nothing when you click it`)
    }
    if (tag === 'form') {
      const onSubmit = attribute(open, 'onSubmit')
      if (!onSubmit) return
      const d = handler(onSubmit.value, functions)
      if (d !== 'something') add('dead-form', line, d === 'soon' ? 'a form that only says that it\'s coming soon' : 'a form that throws away what you type')
    }
  })
}

/** @param {Node} node @param {RegExp} word */
function mentions(node, word) {
  let found = false
  walk(node, (n) => { if (n.type === 'Identifier' && word.test(n.name)) found = true })
  return found
}

/** Waiting for nothing, made-up data, and errors that disappear. @param {Node} ast @param {Add} add @param {{ ui?: boolean }} [options] */
export function fake(ast, add, { ui = true } = {}) {
  walk(ast, (n, parents) => {
    const line = n.loc?.start.line
    // await new Promise((resolve) => setTimeout(resolve, 1000))
    if (n.type === 'AwaitExpression' && n.argument.type === 'NewExpression' && n.argument.callee.name === 'Promise') {
      const fn = n.argument.arguments[0]
      const call = fn?.body?.type === 'BlockStatement' ? fn.body.body.length === 1 && fn.body.body[0].expression : fn?.body
      const ms = call?.type === 'CallExpression' && call.callee.name === 'setTimeout' ? call.arguments[1]?.value : 0
      const again = parents.some((p) => /^(For|While|DoWhile)/.test(p.type)) || parents.some((p) => p.type === 'CatchClause')
        || parents.some((p) => p.type === 'IfStatement' && mentions(p.test, /retr|attempt|tries/i))
      if (ms >= 300 && !again) add('fake-wait', line, `waits ${ms / 1000} second${ms === 1000 ? '' : 's'} and calls it done`)
    }
    if (n.type === 'VariableDeclarator' && n.id.type === 'Identifier' && /^((mock|dummy|fake)(_?[A-Z]\w*|s)?|(sample|demo)_?(data|users?|items|products|posts|orders|rows))$/i.test(n.id.name) && ['ArrayExpression', 'ObjectExpression'].includes(n.init?.type)) {
      const size = n.init.type === 'ArrayExpression' ? n.init.elements.length : n.init.properties.length
      if (size) add('fake-data', line, `${n.id.name} is made up${n.init.type === 'ArrayExpression' ? `, ${size} row${size === 1 ? '' : 's'}` : ''}`)
    }
    if (n.type === 'CatchClause' && n.body.body.every((/** @type {Node} */ s) => does(s) === 'nothing')) {
      const said = [...(n.body.innerComments ?? []), ...n.body.body.flatMap((/** @type {Node} */ s) => s.leadingComments ?? [])].length > 0
      const logs = n.body.body.length > 0
      const inUi = parents.some((p) => p.type === 'JSXAttribute') || parents.some((p) => /Function/.test(p.type) && /^(handle|on)[A-Z]/.test(p.id?.name ?? ''))
        || parents.some((p) => p.type === 'VariableDeclarator' && /^(handle|on)[A-Z]/.test(p.id.name ?? ''))
      if (ui && inUi && !(said && !logs)) add('silent-error', line, logs ? 'when this fails, only the console hears about it' : 'when this fails, nobody hears about it')
    }
  })
}
