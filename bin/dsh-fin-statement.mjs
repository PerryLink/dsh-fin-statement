#!/usr/bin/env node
/**
 * Standalone CLI for dsh-fin-statement.
 *
 * Usage:
 *   dsh-fin-statement check --file statements.json [--format markdown|json]
 *                           [--tolerance 1] [--out report.md]
 *   dsh-fin-statement validate --file statements.json
 */

import { readFile, writeFile } from 'node:fs/promises'
import { checkStatements, validateStatements } from '../lib/statement.mjs'

const argv = process.argv.slice(2)
const command = argv.shift() ?? 'help'
const options = {}
for (let i = 0; i < argv.length; i += 1) {
  const arg = argv[i]
  if (arg === '--help' || arg === '-h') {
    options.help = true
    continue
  }
  if (!arg.startsWith('--')) throw new Error(`unexpected argument: ${arg}`)
  const key = arg.slice(2).replace(/-([a-z])/g, (_, letter) => letter.toUpperCase())
  const value = argv[i + 1]
  if (value === undefined || value.startsWith('--')) throw new Error(`missing value for ${arg}`)
  options[key] = value
  i += 1
}

function usage() {
  console.log(`Usage: dsh-fin-statement <command> [options]

Commands:
  check      validate and run the three-statement arithmetic checks
  validate   validate the input shape without running the checks

Options:
  --help, -h               show this help
  --file <path>            input JSON file (required)
  --format markdown|json   check output format (default: markdown)
  --tolerance <number>     arithmetic tolerance (default: 1)
  --out <path>             write output to a file instead of stdout`)
}

function readJson(path) {
  return readFile(path, 'utf8').then((text) => JSON.parse(text))
}

async function main() {
  if (options.help || command === 'help' || command === '--help' || command === '-h') {
    usage()
    return 0
  }
  if (options.file === undefined) throw new Error('--file is required')
  const input = await readJson(options.file)
  if (command === 'validate') {
    const result = validateStatements(input)
    console.log(JSON.stringify(result, null, 2))
    return result.ok ? 0 : 1
  }
  if (command === 'check') {
    const tolerance = options.tolerance === undefined ? undefined : Number(options.tolerance)
    if (tolerance !== undefined && (!Number.isFinite(tolerance) || tolerance < 0)) throw new Error('tolerance must be a non-negative finite number')
    const result = checkStatements(input, { tolerance, format: options.format ?? 'markdown' })
    if (!result.ok) {
      console.log(JSON.stringify(result, null, 2))
      return 1
    }
    const output = result.format === 'json' || options.format === 'json' ? JSON.stringify(result, null, 2) : result.markdown ?? JSON.stringify(result, null, 2)
    if (options.out !== undefined) {
      await writeFile(options.out, output, 'utf8')
      console.log(JSON.stringify({ ok: true, clean: result.clean, findings: result.findings.length, out: options.out }))
    } else {
      process.stdout.write(output.endsWith('\n') ? output : `${output}\n`)
    }
    return result.clean ? 0 : 2
  }
  throw new Error(`unknown command: ${command}`)
}

try {
  process.exitCode = await main()
} catch (error) {
  console.error(`dsh-fin-statement: ${error instanceof Error ? error.message : String(error)}`)
  process.exitCode = 1
}
