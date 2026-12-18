import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { singleStatements } from './helpers.mjs'

const cli = fileURLToPath(new URL('../bin/dsh-fin-statement.mjs', import.meta.url))
const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
const sha = (data) => createHash('sha256').update(data).digest('hex')

function run(args) {
  return spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8' })
}

async function scratch(statements = singleStatements()) {
  const dir = await mkdtemp(join(tmpdir(), 'dsh-fin-statement-evidence-'))
  const file = join(dir, 'statements.json')
  await writeFile(file, JSON.stringify(statements), 'utf8')
  return {
    dir,
    file,
    out: join(dir, 'workpaper.md'),
    evidence: join(dir, 'evidence.json'),
    async dispose() { await rm(dir, { recursive: true, force: true }) },
  }
}

test('CLI writes a clean workpaper and a linked evidence manifest', async () => {
  const s = await scratch()
  try {
    const inputBefore = await readFile(s.file)
    const result = run(['check', '--file', s.file, '--out', s.out, '--evidence-out', s.evidence, '--at', '2026-12-18T00:00:00Z'])
    assert.equal(result.status, 0, result.stderr)
    const summary = JSON.parse(result.stdout)
    assert.equal(summary.out, s.out)
    assert.equal(summary.evidence, s.evidence)
    assert.equal(summary.clean, true)

    const workpaper = await readFile(s.out)
    const evidenceBytes = await readFile(s.evidence)
    const manifest = JSON.parse(evidenceBytes.toString('utf8'))
    assert.equal(manifest.schema, 'dsh-fin-statement/evidence/v1')
    assert.equal(manifest.tool.name, 'dsh-fin-statement')
    assert.equal(manifest.tool.version, pkg.version)
    assert.equal(manifest.generated_at, '2026-12-18T00:00:00.000Z')
    assert.equal(manifest.inputs[0].path, s.file)
    assert.equal(manifest.inputs[0].sha256, sha(inputBefore))
    assert.equal(manifest.outputs[0].path, s.out)
    assert.equal(manifest.outputs[0].format, 'markdown')
    assert.equal(manifest.outputs[0].sha256, sha(workpaper))
    assert.equal(manifest.result.clean, true)
    assert.equal(manifest.result.errors, 0)
    assert.equal(manifest.result.tolerance, 1)
    assert.equal(manifest.boundary.network, false)
    assert.equal(manifest.boundary.model_calls, false)
    assert.equal(manifest.boundary.writes_input, false)
    assert.equal(summary.evidence_sha256, sha(evidenceBytes))
    assert.deepEqual(await readFile(s.file), inputBefore, 'input file must not be modified')
  } finally {
    await s.dispose()
  }
})

test('CLI evidence records findings and still exits 2', async () => {
  const statements = singleStatements()
  statements.periods[0].incomeStatement.revenue += 10
  const s = await scratch(statements)
  try {
    const result = run(['check', '--file', s.file, '--out', s.out, '--evidence-out', s.evidence, '--at', '2026-12-18T00:00:00Z'])
    assert.equal(result.status, 2, result.stderr)
    const manifest = JSON.parse(await readFile(s.evidence, 'utf8'))
    assert.equal(manifest.result.clean, false)
    assert.equal(manifest.result.errors, 1)
    assert.equal(manifest.result.findings, 1)
    assert.equal(manifest.outputs[0].sha256, sha(await readFile(s.out)))
  } finally {
    await s.dispose()
  }
})

test('CLI evidence is reproducible with a fixed --at', async () => {
  const s = await scratch()
  try {
    const args = ['check', '--file', s.file, '--out', s.out, '--evidence-out', s.evidence, '--at', '2026-12-18T00:00:00Z']
    const first = run(args)
    assert.equal(first.status, 0, first.stderr)
    const firstWorkpaper = await readFile(s.out)
    const firstEvidence = await readFile(s.evidence)
    const second = run(args)
    assert.equal(second.status, 0, second.stderr)
    assert.deepEqual(await readFile(s.out), firstWorkpaper)
    assert.deepEqual(await readFile(s.evidence), firstEvidence)
  } finally {
    await s.dispose()
  }
})

test('CLI evidence works for --format json', async () => {
  const s = await scratch()
  try {
    const out = join(s.dir, 'workpaper.json')
    const result = run(['check', '--file', s.file, '--format', 'json', '--out', out, '--evidence-out', s.evidence, '--at', '2026-12-18T00:00:00Z'])
    assert.equal(result.status, 0, result.stderr)
    const workpaper = await readFile(out)
    assert.equal(JSON.parse(workpaper.toString('utf8')).clean, true)
    const manifest = JSON.parse(await readFile(s.evidence, 'utf8'))
    assert.equal(manifest.outputs[0].format, 'json')
    assert.equal(manifest.outputs[0].sha256, sha(workpaper))
  } finally {
    await s.dispose()
  }
})

test('CLI writes no evidence for invalid input', async () => {
  const s = await scratch({ periods: [] })
  try {
    const result = run(['check', '--file', s.file, '--out', s.out, '--evidence-out', s.evidence, '--at', '2026-12-18T00:00:00Z'])
    assert.equal(result.status, 1)
    assert.equal(JSON.parse(result.stdout).ok, false)
    await assert.rejects(readFile(s.evidence), /ENOENT/)
    await assert.rejects(readFile(s.out), /ENOENT/)
  } finally {
    await s.dispose()
  }
})

test('CLI refuses option combinations that cannot produce evidence', async () => {
  const s = await scratch()
  try {
    const withoutOut = run(['check', '--file', s.file, '--evidence-out', s.evidence, '--at', '2026-12-18T00:00:00Z'])
    assert.equal(withoutOut.status, 1)
    assert.match(withoutOut.stderr, /--evidence-out requires --out/)

    const withoutEvidence = run(['check', '--file', s.file, '--at', '2026-12-18T00:00:00Z'])
    assert.equal(withoutEvidence.status, 1)
    assert.match(withoutEvidence.stderr, /--at requires --evidence-out/)

    const invalidAt = run(['check', '--file', s.file, '--out', s.out, '--evidence-out', s.evidence, '--at', 'not-a-time'])
    assert.equal(invalidAt.status, 1)
    assert.match(invalidAt.stderr, /invalid evidence timestamp/)
    await assert.rejects(readFile(s.out), /ENOENT/)
    await assert.rejects(readFile(s.evidence), /ENOENT/)

    const validateWithEvidence = run(['validate', '--file', s.file, '--evidence-out', s.evidence])
    assert.equal(validateWithEvidence.status, 1)
    assert.match(validateWithEvidence.stderr, /only supported by the check command/)
  } finally {
    await s.dispose()
  }
})

test('CLI refuses to overwrite the input or to reuse the evidence path', async () => {
  const s = await scratch()
  try {
    const inputBefore = await readFile(s.file)
    const overwriteInput = run(['check', '--file', s.file, '--out', s.file, '--evidence-out', s.evidence])
    assert.equal(overwriteInput.status, 1)
    assert.match(overwriteInput.stderr, /--out must not overwrite the input file/)
    assert.deepEqual(await readFile(s.file), inputBefore)

    const evidenceAsInput = run(['check', '--file', s.file, '--out', s.out, '--evidence-out', s.file])
    assert.equal(evidenceAsInput.status, 1)
    assert.match(evidenceAsInput.stderr, /--evidence-out must not overwrite the input file/)
    assert.deepEqual(await readFile(s.file), inputBefore)

    const sameOutput = run(['check', '--file', s.file, '--out', s.out, '--evidence-out', s.out])
    assert.equal(sameOutput.status, 1)
    assert.match(sameOutput.stderr, /--evidence-out must not overwrite --out/)
  } finally {
    await s.dispose()
  }
})

test('CLI --help documents the evidence options', () => {
  const result = run(['--help'])
  assert.equal(result.status, 0, result.stderr)
  assert.match(result.stdout, /--evidence-out <path>/)
  assert.match(result.stdout, /--at <ISO-8601>/)
  assert.match(result.stdout, /SHA-256 evidence manifest/)
})
