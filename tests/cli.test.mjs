import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const cli = fileURLToPath(new URL('../bin/dsh-fin-statement.mjs', import.meta.url))
const valid = {
  entity: '示例制造有限公司',
  currency: 'CNY',
  periods: [{
    label: '2025',
    balanceSheet: {
      assets: { cash: 20, current: 30, nonCurrent: 70, total: 100 },
      liabilities: { current: 40, nonCurrent: 10, total: 50 },
      equity: { shareCapital: 100, retainedEarnings: -50, other: 0, total: 50 },
    },
    incomeStatement: {
      revenue: 100, cost: 140, operatingExpenses: 20, operatingProfit: -60,
      nonOperatingNet: 5, profitBeforeTax: -55, incomeTax: -5, netProfit: -50,
    },
    cashFlow: {
      operating: -30, investing: -20, financing: 10, netIncrease: -40,
      beginningCash: 60, endingCash: 20,
    },
  }],
}

function run(args) {
  return spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8' })
}

async function scratch() {
  const dir = await mkdtemp(join(tmpdir(), 'dsh-fin-statement-cli-'))
  const file = join(dir, 'statements.json')
  await writeFile(file, JSON.stringify(valid), 'utf8')
  return { dir, file, async dispose() { await rm(dir, { recursive: true, force: true }) } }
}

test('CLI check renders JSON and Markdown', async () => {
  const s = await scratch()
  try {
    const json = run(['check', '--file', s.file, '--format', 'json'])
    assert.equal(json.status, 0, json.stderr)
    const parsed = JSON.parse(json.stdout)
    assert.equal(parsed.ok, true)
    assert.equal(parsed.clean, true)

    const markdown = run(['check', '--file', s.file])
    assert.equal(markdown.status, 0, markdown.stderr)
    assert.match(markdown.stdout, /三表勾稽工作底稿/)

    const help = run(['--help'])
    assert.equal(help.status, 0, help.stderr)
    assert.match(help.stdout, /^Usage: dsh-fin-statement /)
  } finally {
    await s.dispose()
  }
})

test('CLI check exits non-zero when findings exist', async () => {
  const s = await scratch()
  try {
    const bad = structuredClone(valid)
    bad.periods[0].balanceSheet.assets.total = 110
    const file = join(s.dir, 'bad.json')
    await writeFile(file, JSON.stringify(bad), 'utf8')
    const result = run(['check', '--file', file])
    assert.equal(result.status, 2)
    assert.match(result.stdout, /资产负债表不平/)
  } finally {
    await s.dispose()
  }
})
