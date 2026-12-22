#!/usr/bin/env node
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { finish } from './index.js'
import { markdown, report } from './report.js'

const HELP = `finish-the-app [folder] [options]

Lists what your app only pretends to do, what goes wrong without telling you, and what is left from the template.
It reads your files. It changes nothing and sends nothing.

  --all        show everything, not the first six of each kind
  --markdown   a list to tick off:  finish-the-app --markdown > LEFT.md
  --json       everything as JSON
  --check      end with 1 when something does nothing yet or goes wrong quietly

Write finish-ok in a comment on the line, or the one above it, for something that is meant to be that way.`

try {
  const { values, positionals } = parseArgs({ allowPositionals: true, options: { all: { type: 'boolean' }, markdown: { type: 'boolean' }, json: { type: 'boolean' }, check: { type: 'boolean' }, help: { type: 'boolean', short: 'h' } } })
  if (values.help) { console.log(HELP); process.exit(0) }
  const root = resolve(positionals[0] ?? '.')
  if (!existsSync(root)) throw new Error(`There is no ${root}`)
  const result = finish(root)
  console.log(values.json ? JSON.stringify(result, null, 2) : values.markdown ? markdown(result.findings) : report(result, { all: values.all }))
  if (values.check && result.findings.some((f) => f.group !== 'still looks generated')) process.exitCode = 1
} catch (error) {
  console.error(/** @type {Error} */ (error).message)
  process.exitCode = 2
}
