import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import test from 'node:test'
import {
  EVIDENCE_HASH_ALGORITHM,
  EVIDENCE_SCHEMA,
  buildEvidenceManifest,
  normalizeTimestamp,
  renderEvidenceJson,
  sha256Hex,
} from '../lib/evidence.mjs'

const sha = (data) => createHash('sha256').update(data).digest('hex')

function sampleResult(overrides = {}) {
  return {
    ok: true,
    clean: true,
    periodCount: 2,
    findings: [],
    summary: { errors: 0, warnings: 0 },
    ...overrides,
  }
}

function sampleManifest(overrides = {}) {
  return buildEvidenceManifest({
    input: { path: 'statements.json', bytes: Buffer.from('{"periods":[]}\n', 'utf8') },
    workpaper: { path: 'workpaper.md', bytes: '# 三表勾稽工作底稿\n', format: 'markdown' },
    result: sampleResult(),
    toolVersion: '0.2.4',
    generatedAt: '2026-12-18T08:00:00+08:00',
    tolerance: 1,
    ...overrides,
  })
}

test('sha256Hex hashes UTF-8 text and buffers identically', () => {
  assert.equal(sha256Hex('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
  assert.equal(sha256Hex(Buffer.from('数据', 'utf8')), sha(Buffer.from('数据', 'utf8')))
  assert.equal(sha256Hex(new Uint8Array([0, 1, 2])), sha(Buffer.from([0, 1, 2])))
})

test('normalizeTimestamp canonicalizes and rejects invalid values', () => {
  assert.equal(normalizeTimestamp('2026-12-18T08:00:00+08:00'), '2026-12-18T00:00:00.000Z')
  assert.equal(normalizeTimestamp('2026-12-18T00:00:00Z'), '2026-12-18T00:00:00.000Z')
  assert.throws(() => normalizeTimestamp('not-a-time'), /invalid evidence timestamp/)
  assert.throws(() => normalizeTimestamp(''), /ISO-8601/)
  assert.throws(() => normalizeTimestamp(undefined), /ISO-8601/)
})

test('manifest binds input bytes, workpaper bytes, version, timestamp and boundary', () => {
  const input = Buffer.from('{"entity":"示例","periods":[]}\n', 'utf8')
  const workpaper = '# 三表勾稽工作底稿\n\n- 结论：clean\n'
  const manifest = sampleManifest({
    input: { path: 'statements.json', bytes: input },
    workpaper: { path: 'workpaper.md', bytes: workpaper, format: 'markdown' },
  })

  assert.equal(manifest.schema, EVIDENCE_SCHEMA)
  assert.equal(manifest.hash_algorithm, EVIDENCE_HASH_ALGORITHM)
  assert.equal(manifest.tool.name, 'dsh-fin-statement')
  assert.equal(manifest.tool.version, '0.2.4')
  assert.equal(manifest.generated_at, '2026-12-18T00:00:00.000Z')
  assert.deepEqual(manifest.inputs, [{
    role: 'statements',
    path: 'statements.json',
    bytes: input.length,
    sha256: sha(input),
  }])
  assert.deepEqual(manifest.outputs, [{
    role: 'workpaper',
    path: 'workpaper.md',
    format: 'markdown',
    bytes: Buffer.byteLength(workpaper, 'utf8'),
    sha256: sha(workpaper),
  }])
  assert.deepEqual(manifest.result, {
    ok: true,
    clean: true,
    errors: 0,
    warnings: 0,
    findings: 0,
    periods: 2,
    tolerance: 1,
  })
  assert.equal(manifest.boundary.network, false)
  assert.equal(manifest.boundary.model_calls, false)
  assert.equal(manifest.boundary.writes_input, false)
  assert.equal(manifest.boundary.deterministic_checks, true)
  assert.match(manifest.boundary.statement, /not an audit opinion/i)
  assert.match(manifest.boundary.statement, /not a trusted timestamp or digital signature/)
  assert.equal(manifest.boundary.disclaimer, '仅算术勾稽，不是审计意见/税务结论')
})

test('manifest carries findings summary, JSON format and effective tolerance', () => {
  const manifest = sampleManifest({
    workpaper: { path: 'workpaper.json', bytes: '{}', format: 'json' },
    result: sampleResult({
      clean: false,
      findings: [{ code: 'BS_BALANCE', severity: 'error' }],
      summary: { errors: 1, warnings: 0 },
    }),
    tolerance: 0,
  })
  assert.equal(manifest.result.clean, false)
  assert.equal(manifest.result.errors, 1)
  assert.equal(manifest.result.findings, 1)
  assert.equal(manifest.result.tolerance, 0)
  assert.equal(manifest.outputs[0].format, 'json')
})

test('manifest rejects a failed check result and missing fields', () => {
  assert.throws(
    () => sampleManifest({ result: { ok: false, error: '输入无效' } }),
    /successful check result/,
  )
  assert.throws(() => sampleManifest({ toolVersion: '' }), /toolVersion is required/)
  assert.throws(() => sampleManifest({ input: { path: 'x', bytes: 42 } }), /string, Buffer or Uint8Array/)
})

test('renderEvidenceJson is stable, parseable and ends with a newline', () => {
  const manifest = sampleManifest()
  const first = renderEvidenceJson(manifest)
  const second = renderEvidenceJson(sampleManifest())
  assert.equal(first, second)
  assert.ok(first.endsWith('\n'))
  assert.deepEqual(JSON.parse(first), manifest)
  assert.equal(first, `${JSON.stringify(manifest, null, 2)}\n`)
})
