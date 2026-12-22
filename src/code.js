import { parse as babel } from '@babel/parser'

/** @typedef {any} Node */

/** @param {string} text @param {string} file @returns {Node | null} */
export function parse(text, file) {
  try {
    return babel(text, { sourceType: 'unambiguous', errorRecovery: true, plugins: [...(/\.[cm]?ts$/.test(file) ? [] : /** @type {const} */ (['jsx'])), ...(/\.[cm]?tsx?$/.test(file) ? /** @type {const} */ (['typescript']) : []), 'decorators'] })
  } catch { return null }
}

const SKIP = new Set(['loc', 'start', 'end', 'range', 'extra', 'leadingComments', 'trailingComments', 'innerComments', 'errors', 'comments', 'tokens'])

/** @param {Node} node @param {(node: Node, parents: Node[]) => void} visit @param {Node[]} [parents] */
export function walk(node, visit, parents = []) {
  if (!node || typeof node.type !== 'string') return
  visit(node, parents)
  const inside = [...parents, node]
  for (const key in node) {
    if (SKIP.has(key)) continue
    const value = node[key]
    if (Array.isArray(value)) for (const v of value) walk(v, visit, inside)
    else if (value && typeof value === 'object' && typeof value.type === 'string') walk(value, visit, inside)
  }
}

/** "Button", "Dialog.Trigger" @param {Node} name @returns {string} */
export const tagName = (name) => (name?.type === 'JSXIdentifier' ? name.name : name?.type === 'JSXMemberExpression' ? `${tagName(name.object)}.${tagName(name.property)}` : '')

/** @param {Node} element JSXOpeningElement @param {string} name */
export const attribute = (element, name) => element.attributes.find((/** @type {Node} */ a) => a.type === 'JSXAttribute' && a.name.name === name)

/** The text of a value when it can be known. An unknown part of a template becomes "*". @param {Node} node @returns {string | null} */
export function text(node) {
  if (!node) return null
  if (node.type === 'JSXExpressionContainer') return text(node.expression)
  if (node.type === 'StringLiteral') return node.value
  if (node.type === 'TemplateLiteral') return node.quasis.map((/** @type {Node} */ q) => q.value.cooked ?? '').join('*')
  return null
}

/** What a person would read on it. @param {Node} element JSXElement @returns {string} */
export function label(element) {
  /** @type {string[]} */
  const words = []
  walk(element, (n) => {
    if (n.type === 'JSXText') words.push(n.value)
    if (n.type === 'JSXExpressionContainer' && n.expression.type === 'StringLiteral') words.push(n.expression.value)
  })
  const said = words.join(' ').replace(/\s+/g, ' ').trim()
  const aria = text(attribute(element.openingElement, 'aria-label')?.value)
  return (said || aria || '').slice(0, 40)
}
