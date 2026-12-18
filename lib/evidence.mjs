/**
 * dsh-fin-statement — deterministic evidence manifest.
 *
 * Pure, dependency-free (Node built-in `node:crypto` only) helpers that bind a
 * statements input file and the workpaper generated from it to SHA-256 digests,
 * the tool version, a timestamp and an explicit scope boundary. No network, no
 * model calls, no file I/O: the caller supplies the bytes and writes the
 * manifest where it chooses.
 *
 * The manifest is deliberately a flat, self-describing JSON document so it can
 * be archived or forwarded as-is alongside an audit-log or IR record. It is
 * NOT an audit opinion, attestation, tax conclusion or trusted timestamp.
 */
import { createHash } from 'node:crypto'
import { DISCLAIMER } from './statement.mjs'

export const EVIDENCE_SCHEMA = 'dsh-fin-statement/evidence/v1'
export const EVIDENCE_TOOL_NAME = 'dsh-fin-statement'
export const EVIDENCE_HASH_ALGORITHM = 'sha256'

/** Lowercase hex SHA-256 of a Buffer, string (UTF-8) or Uint8Array. */
export function sha256Hex(data) {
  return createHash('sha256').update(data).digest('hex')
}

/**
 * Normalize a caller-supplied timestamp to canonical ISO-8601 UTC. Throws on a
 * non-string or an unparseable value. The timestamp is recorded by the caller
 * or the local clock; it is never fetched from a network time source.
 */
export function normalizeTimestamp(value) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error('evidence timestamp must be an ISO-8601 string')
  }
  const parsed = Date.parse(value)
  if (!Number.isFinite(parsed)) throw new Error(`invalid evidence timestamp: ${value}`)
  return new Date(parsed).toISOString()
}

function toBuffer(data) {
  if (Buffer.isBuffer(data)) return data
  if (data instanceof Uint8Array) return Buffer.from(data)
  if (typeof data === 'string') return Buffer.from(data, 'utf8')
  throw new Error('evidence content must be a string, Buffer or Uint8Array')
}

function integerOr(value, fallback) {
  return Number.isInteger(value) && value >= 0 ? value : fallback
}

/**
 * Build an evidence manifest for one check run.
 *
 * @param {object} input
 * @param {{path: string, bytes: Buffer|string|Uint8Array}} input.input original statements bytes/path
 * @param {{path: string, bytes: Buffer|string|Uint8Array, format: 'markdown'|'json'}} input.workpaper generated workpaper bytes/path
 * @param {object} input.result result of checkStatements (ok:true shape)
 * @param {string} input.toolVersion dsh-fin-statement package version
 * @param {string} input.generatedAt ISO-8601 timestamp (normalized to UTC)
 * @param {number} [input.tolerance] effective arithmetic tolerance
 * @returns {object} deterministic evidence manifest (timestamp aside)
 */
export function buildEvidenceManifest({ input, workpaper, result, toolVersion, generatedAt, tolerance }) {
  if (!input || typeof input.path !== 'string') throw new Error('input.path is required')
  if (!workpaper || typeof workpaper.path !== 'string') throw new Error('workpaper.path is required')
  if (!result || result.ok !== true) throw new Error('evidence requires a successful check result')
  if (typeof toolVersion !== 'string' || toolVersion.trim() === '') throw new Error('toolVersion is required')
  const inputBytes = toBuffer(input.bytes)
  const workpaperBytes = toBuffer(workpaper.bytes)
  const format = workpaper.format === 'json' ? 'json' : 'markdown'
  const effectiveTolerance = typeof tolerance === 'number' && Number.isFinite(tolerance) && tolerance >= 0 ? tolerance : 1
  return {
    schema: EVIDENCE_SCHEMA,
    hash_algorithm: EVIDENCE_HASH_ALGORITHM,
    tool: {
      name: EVIDENCE_TOOL_NAME,
      version: toolVersion,
    },
    generated_at: normalizeTimestamp(generatedAt),
    inputs: [{
      role: 'statements',
      path: input.path,
      bytes: inputBytes.length,
      sha256: sha256Hex(inputBytes),
    }],
    outputs: [{
      role: 'workpaper',
      path: workpaper.path,
      format,
      bytes: workpaperBytes.length,
      sha256: sha256Hex(workpaperBytes),
    }],
    result: {
      ok: true,
      clean: result.clean === true,
      errors: integerOr(result.summary?.errors, 0),
      warnings: integerOr(result.summary?.warnings, 0),
      findings: integerOr(result.findings?.length, 0),
      periods: integerOr(result.periodCount, 0),
      tolerance: effectiveTolerance,
    },
    boundary: {
      statement: 'This manifest records the SHA-256 digests of the input statements and the workpaper produced by a deterministic arithmetic tie-out. It is not an audit opinion, attestation, tax conclusion, or accounting-standard interpretation, and it is not a trusted timestamp or digital signature. No model or network is used, and the input file is not modified.',
      disclaimer: DISCLAIMER,
      deterministic_checks: true,
      network: false,
      model_calls: false,
      writes_input: false,
      timestamp_source: 'caller-supplied ISO-8601 value (--at) or local clock; not a trusted timestamp',
    },
  }
}

/** Serialize a manifest with stable 2-space indentation and a trailing newline. */
export function renderEvidenceJson(manifest) {
  return `${JSON.stringify(manifest, null, 2)}\n`
}
