#!/usr/bin/env node
/**
 * Standalone CLI for dsh-fin-statement.
 *
 * Usage:
 *   dsh-fin-statement check --file statements.json [--format markdown|json]
 *                           [--tolerance 1] [--out report.md]
 *                           [--evidence-out evidence.json] [--at 2026-12-18T00:00:00Z]
 *   dsh-fin-statement validate --file statements.json
 *
 * `--evidence-out` records SHA-256 digests of the exact input bytes and the
 * written workpaper, plus the tool version, timestamp and scope boundary. It
 * requires `--out`, never modifies the input file, and makes no network or
 * model calls.
 */

import { readFileSync } from 'node:fs'
import { readFile, realpath, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { EVIDENCE_HASH_ALGORITHM, buildEvidenceManifest, normalizeTimestamp, renderEvidenceJson, sha256Hex } from '../lib/evidence.mjs'
import { checkStatements, validateStatements } from '../lib/statement.mjs'

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))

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
  --out <path>             write output to a file instead of stdout
  --evidence-out <path>    write a deterministic SHA-256 evidence manifest (requires --out)
  --at <ISO-8601>          evidence timestamp (default: current time; requires --evidence-out)

Evidence manifest:
  The ${EVIDENCE_HASH_ALGORITHM.toUpperCase()} manifest records input/workpaper digests, tool version,
  timestamp and scope boundary. It never writes the input file and makes no
  model or network call. Use --at for a reproducible timestamp.`)
}

async function readInput(filePath) {
  const bytes = await readFile(filePath)
  let input
  try {
    input = JSON.parse(bytes.toString('utf8'))
  } catch (error) {
    throw new Error(`cannot parse ${filePath} as JSON: ${error instanceof Error ? error.message : String(error)}`)
  }
  return { bytes, input }
}

/**
 * Refuse an output path that resolves to the same file as an input path. Both
 * the lexical resolved path and the real path (for existing files and symlinks)
 * are compared; anything else is left to the caller.
 */
async function assertDistinctPath(first, second, message) {
  if (path.resolve(first) === path.resolve(second)) throw new Error(message)
  let realFirst
  let realSecond
  try {
    [realFirst, realSecond] = await Promise.all([realpath(first), realpath(second)])
  } catch {
    return
  }
  if (realFirst === realSecond) throw new Error(message)
}

async function main() {
  if (options.help || command === 'help' || command === '--help' || command === '-h') {
    usage()
    return 0
  }
  if (command !== 'check' && command !== 'validate') throw new Error(`unknown command: ${command}`)
  if (options.file === undefined) throw new Error('--file is required')

  const { bytes: inputBytes, input } = await readInput(options.file)
  if (command === 'validate') {
    if (options.evidenceOut !== undefined || options.at !== undefined) {
      throw new Error('--evidence-out and --at are only supported by the check command')
    }
    const result = validateStatements(input)
    console.log(JSON.stringify(result, null, 2))
    return result.ok ? 0 : 1
  }

  if (options.evidenceOut !== undefined && options.out === undefined) throw new Error('--evidence-out requires --out')
  if (options.at !== undefined && options.evidenceOut === undefined) throw new Error('--at requires --evidence-out')
  if (options.out !== undefined) await assertDistinctPath(options.file, options.out, '--out must not overwrite the input file')
  if (options.evidenceOut !== undefined) {
    await assertDistinctPath(options.file, options.evidenceOut, '--evidence-out must not overwrite the input file')
    await assertDistinctPath(options.out, options.evidenceOut, '--evidence-out must not overwrite --out')
  }
  const evidenceTimestamp = options.evidenceOut === undefined ? undefined : normalizeTimestamp(options.at ?? new Date().toISOString())

  const tolerance = options.tolerance === undefined ? undefined : Number(options.tolerance)
  if (tolerance !== undefined && (!Number.isFinite(tolerance) || tolerance < 0)) throw new Error('tolerance must be a non-negative finite number')
  const format = options.format ?? 'markdown'
  const result = checkStatements(input, { tolerance, format })
  if (!result.ok) {
    console.log(JSON.stringify(result, null, 2))
    return 1
  }
  const output = format === 'json' ? JSON.stringify(result, null, 2) : result.markdown ?? JSON.stringify(result, null, 2)
  if (options.out !== undefined) {
    await writeFile(options.out, output, 'utf8')
    const summary = { ok: true, clean: result.clean, findings: result.findings.length, out: options.out }
    if (options.evidenceOut !== undefined) {
      const manifest = buildEvidenceManifest({
        input: { path: options.file, bytes: inputBytes },
        workpaper: { path: options.out, bytes: output, format },
        result,
        toolVersion: pkg.version,
        generatedAt: evidenceTimestamp,
        tolerance: tolerance ?? 1,
      })
      const evidenceText = renderEvidenceJson(manifest)
      await writeFile(options.evidenceOut, evidenceText, 'utf8')
      summary.evidence = options.evidenceOut
      summary.evidence_sha256 = sha256Hex(evidenceText)
    }
    console.log(JSON.stringify(summary))
  } else {
    process.stdout.write(output.endsWith('\n') ? output : `${output}\n`)
  }
  return result.clean ? 0 : 2
}

try {
  process.exitCode = await main()
} catch (error) {
  console.error(`dsh-fin-statement: ${error instanceof Error ? error.message : String(error)}`)
  process.exitCode = 1
}
