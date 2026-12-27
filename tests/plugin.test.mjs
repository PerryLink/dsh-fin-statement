import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { apply, inject, name, TOOL_NAME, TOOL_NAMES } from '../index.js'
import { CHECK_CODES, DEFAULT_TOLERANCE, DISCLAIMER } from '../lib/statement.mjs'
import {
  assertLosslessJson,
  assertSupportedSchema,
  period2025,
  singleStatements,
  singleStatementsWithRollforward,
  twoPeriodStatements,
  validateValue,
} from './helpers.mjs'

// ---------------------------------------------------------------------------
// Test harness
// ---------------------------------------------------------------------------

function mockContext() {
  const tools = new Map()
  const effects = []
  const ctx = {
    tools: {
      register(tool) {
        tools.set(tool.name, tool)
        return () => { tools.delete(tool.name) }
      },
    },
    effect(fn, label) {
      const cleanup = fn()
      effects.push({ label, cleanup })
      return () => { if (typeof cleanup === 'function') cleanup() }
    },
  }
  return { ctx, tools, effects }
}

function setup(t) {
  const mock = mockContext()
  apply(mock.ctx)
  t.after(() => {
    for (const effect of mock.effects) {
      if (typeof effect.cleanup === 'function') effect.cleanup()
    }
  })
  return mock
}

function toolOf(mock, toolName = TOOL_NAME) {
  const tool = mock.tools.get(toolName)
  assert.ok(tool, `tool ${toolName} must be registered`)
  return tool
}

async function callTool(tool, args = {}) {
  assertSupportedSchema(tool.parameters, `${tool.name}.parameters`)
  assertSupportedSchema(tool.output.schema, `${tool.name}.output.schema`)
  assert.equal(typeof tool.description, 'string')
  assert.ok(tool.description.length > 0, 'tool description must not be empty')
  const value = await tool.execute(args, {})
  assertLosslessJson(value)
  assert.ok(value !== null && typeof value === 'object' && !Array.isArray(value), `${tool.name} output must be an object`)
  validateValue(tool.output.schema, value)
  const blocks = tool.output.render(args, value)
  assert.ok(Array.isArray(blocks) && blocks.length > 0, `${tool.name} render must return content blocks`)
  for (const block of blocks) assert.equal(block.type, 'text')
  const text = blocks.map((block) => block.text).join('\n')
  assert.equal(typeof text, 'string')
  return { value, text }
}

// ---------------------------------------------------------------------------
// Registration
// ---------------------------------------------------------------------------

test('apply registers fin_statement_check and cleanup removes it', () => {
  const mock = mockContext()
  apply(mock.ctx)

  assert.equal(name, 'dsh-fin-statement')
  assert.deepEqual([...TOOL_NAMES], ['fin_statement_check'])
  assert.equal(TOOL_NAME, 'fin_statement_check')
  assert.deepEqual([...inject], ['tools'])
  assert.deepEqual([...mock.tools.keys()], ['fin_statement_check'])

  const tool = toolOf(mock)
  assert.equal(typeof tool.execute, 'function')
  assert.equal(typeof tool.output.render, 'function')
  assertSupportedSchema(tool.parameters, 'parameters')
  assertSupportedSchema(tool.output.schema, 'output.schema')

  // Parameter schema surface.
  assert.deepEqual(tool.parameters.required, ['statements'])
  assert.equal(tool.parameters.additionalProperties, false)
  assert.equal(tool.parameters.properties.statements.type, 'object')
  assert.deepEqual(tool.parameters.properties.statements.required, ['periods'])
  assert.deepEqual(tool.parameters.properties.format.enum, ['markdown', 'json'])
  assert.equal(tool.parameters.properties.tolerance.type, 'number')

  // Output schema surface.
  assert.deepEqual(tool.output.schema.required, ['ok'])
  assert.equal(tool.output.schema.additionalProperties, false)
  assert.deepEqual(tool.output.schema.properties.findings.items.required, [
    'code', 'severity', 'message', 'expected', 'actual', 'difference', 'period',
  ])
  assert.deepEqual(tool.output.schema.properties.findings.items.properties.severity.enum, ['error', 'warning'])
  assert.deepEqual(tool.output.schema.properties.summary.required, ['errors', 'warnings'])

  assert.equal(mock.effects.length, 1)
  assert.match(mock.effects[0].label, /dsh-fin-statement/)
  mock.effects[0].cleanup()
  assert.equal(mock.tools.size, 0)
})

// ---------------------------------------------------------------------------
// Tool calls
// ---------------------------------------------------------------------------

test('clean statements return a Markdown workpaper by default', async (t) => {
  const mock = setup(t)
  const tool = toolOf(mock)
  const statements = singleStatementsWithRollforward()
  const { value, text } = await callTool(tool, { statements })

  assert.equal(value.ok, true)
  assert.equal(value.clean, true)
  assert.equal(value.entity, '示例制造有限公司')
  assert.equal(value.currency, 'CNY')
  assert.equal(value.periodCount, 1)
  assert.deepEqual(value.findings, [])
  assert.deepEqual(value.summary, { errors: 0, warnings: 0 })
  assert.equal(value.markdown, text)
  assert.match(text, /^# 三表勾稽工作底稿/)
  assert.ok(text.includes(DISCLAIMER))
  assert.match(text, /仅算术勾稽，不是审计意见\/税务结论/)
  assert.match(text, /共执行 14 项检查，全部通过/)
})

test('format=json returns structured findings without markdown', async (t) => {
  const mock = setup(t)
  const tool = toolOf(mock)
  const statements = singleStatementsWithRollforward()
  statements.periods[0].balanceSheet.assets.current = 100
  statements.periods[0].balanceSheet.assets.nonCurrent = 900 // total 1060; assets.total check off by +60
  statements.equityRollforward.dividends = 60 // rollforward off by +20

  const { value, text } = await callTool(tool, { statements, format: 'json' })
  assert.equal(value.ok, true)
  assert.equal(value.clean, false)
  assert.equal('markdown' in value, false)
  assert.deepEqual(value.findings.map((finding) => finding.code), [
    'BS_ASSETS_TOTAL',
    'BS_CASH_EXCEEDS_CURRENT',
    'EQ_ROLLFORWARD',
  ])
  assert.deepEqual(value.summary, { errors: 2, warnings: 1 })
  assert.deepEqual(JSON.parse(text), value)

  const warning = value.findings.find((finding) => finding.code === 'BS_CASH_EXCEEDS_CURRENT')
  assert.equal(warning.severity, 'warning')
  assert.equal(warning.expected, 100)
  assert.equal(warning.actual, 140)
  assert.equal(warning.difference, 40)
})

test('omitted optional metadata yields empty strings and schema-valid output', async (t) => {
  const mock = setup(t)
  const tool = toolOf(mock)
  const { value } = await callTool(tool, { statements: { periods: [period2025()] } })
  assert.equal(value.ok, true)
  assert.equal(value.entity, '')
  assert.equal(value.currency, '')
  assert.equal(value.clean, true)
  assert.match(value.markdown, /- 主体：（未提供）/)
  assert.match(value.markdown, /- 币种：（未提供）/)
})

test('malformed arguments return ok:false without throwing', async (t) => {
  const mock = setup(t)
  const tool = toolOf(mock)

  const nonNumber = singleStatements()
  nonNumber.periods[0].incomeStatement.revenue = '1200'

  const cases = [
    [{}, /statements 必须为对象/],
    [{ statements: null }, /statements 必须为对象/],
    [{ statements: { periods: [] } }, /statements\.periods 不能为空数组/],
    [{ statements: nonNumber }, /incomeStatement\.revenue 必须为有限数值/],
    [{ statements: singleStatements(), tolerance: -1 }, /tolerance 必须为非负有限数值/],
    [{ statements: singleStatements(), tolerance: '1' }, /tolerance 必须为非负有限数值/],
    [{ statements: singleStatements(), format: 'xml' }, /format 必须为 markdown 或 json/],
    [null, /statements 必须为对象/],
    [[], /statements 必须为对象/],
    ['x', /statements 必须为对象/],
  ]

  for (const [args, pattern] of cases) {
    const { value, text } = await callTool(tool, args)
    assert.equal(value.ok, false)
    assert.match(value.error, pattern)
    assert.match(text, /^fin_statement_check 失败：/)
    assert.equal('findings' in value, false)
    assert.equal('summary' in value, false)
    assert.equal('clean' in value, false)
  }
})

test('tolerance argument overrides the default through the tool', async (t) => {
  const mock = setup(t)
  const tool = toolOf(mock)
  const statements = singleStatements()
  statements.periods[0].balanceSheet.assets.current = 250 // BS_ASSETS_TOTAL diff +50

  const strict = await callTool(tool, { statements })
  assert.equal(strict.value.ok, true)
  assert.equal(strict.value.clean, false)
  assert.deepEqual(strict.value.findings.map((finding) => finding.code), ['BS_ASSETS_TOTAL'])

  const loose = await callTool(tool, { statements, tolerance: 50 })
  assert.equal(loose.value.ok, true)
  assert.equal(loose.value.clean, true)
  assert.deepEqual(loose.value.findings, [])
  assert.match(loose.text, /\*\*clean\*\*/)

  const stillStrict = await callTool(tool, { statements, tolerance: 49.9 })
  assert.equal(stillStrict.value.clean, false)
  assert.deepEqual(stillStrict.value.findings.map((finding) => finding.code), ['BS_ASSETS_TOTAL'])

  const zero = await callTool(tool, { statements, tolerance: 0 })
  assert.equal(zero.value.clean, false)
})

test('unknown payload fields and unknown top-level arguments are ignored', async (t) => {
  const mock = setup(t)
  const tool = toolOf(mock)

  const plain = singleStatements()
  const extra = singleStatements()
  extra.extraTop = { anything: true }
  extra.cashFlowNotes = { depreciation: 50 }
  extra.periods[0].extraPeriod = 'ignored'
  extra.periods[0].balanceSheet.assets.extra = 999
  extra.periods[0].incomeStatement.extra = 'ignored'
  extra.periods[0].cashFlow.extra = 'ignored'

  const a = await callTool(tool, { statements: plain })
  const b = await callTool(tool, { statements: extra, tolerence: 99, unknownArg: true })
  assert.equal(b.value.ok, true)
  assert.equal(b.value.clean, true)
  assert.deepEqual(b.value, a.value)
  assert.equal(b.text, a.text)
})

test('multi-period cash continuity and cash tie failures render in the workpaper', async (t) => {
  const mock = setup(t)
  const tool = toolOf(mock)
  const statements = twoPeriodStatements({ withRollforward: true })

  // 2024 ending cash moves to 90 while staying internally consistent.
  statements.periods[0].cashFlow.financing = 10
  statements.periods[0].cashFlow.netIncrease = 90
  statements.periods[0].cashFlow.endingCash = 90
  statements.periods[0].balanceSheet.assets.cash = 90
  // 2025 balance-sheet cash no longer matches its cash-flow ending cash (140).
  statements.periods[1].balanceSheet.assets.cash = 150

  const { value, text } = await callTool(tool, { statements })
  assert.equal(value.ok, true)
  assert.equal(value.periodCount, 2)
  assert.equal(value.clean, false)
  assert.deepEqual(value.findings.map((finding) => finding.code), ['CF_CASH_TIE', 'CF_LINK'])
  assert.deepEqual(value.summary, { errors: 2, warnings: 0 })
  assert.match(text, /### 期间 2024/)
  assert.match(text, /### 期间 2025/)
  assert.match(text, /`CF_CASH_TIE`/)
  assert.match(text, /`CF_LINK`/)
  assert.match(text, /共执行 26 项检查/)
  assert.match(text, /## 留存收益滚动表（equityRollforward → 最后一期 2025）/)
})

test('render for markdown returns only the workpaper; render for json returns JSON', async (t) => {
  const mock = setup(t)
  const tool = toolOf(mock)
  const statements = singleStatements()

  const markdownResult = await callTool(tool, { statements })
  assert.equal(markdownResult.text, markdownResult.value.markdown)

  const jsonResult = await callTool(tool, { statements, format: 'json' })
  assert.equal('markdown' in jsonResult.value, false)
  assert.doesNotThrow(() => JSON.parse(jsonResult.text))
  assert.equal(jsonResult.text, JSON.stringify(jsonResult.value, null, 2))
})

// ---------------------------------------------------------------------------
// Manifest, bundle patch, display resources and README coherence
// ---------------------------------------------------------------------------

test('manifest, bundle patch, locales, icon and README are coherent', async () => {
  const root = new URL('../', import.meta.url)
  const pkg = JSON.parse(await readFile(new URL('package.json', root), 'utf8'))

  assert.equal(pkg.name, 'dsh-fin-statement')
  assert.equal(pkg.version, '0.2.7')
  assert.equal(pkg.license, 'Apache-2.0')
  assert.equal(pkg.type, 'module')
  assert.equal(pkg.main, './index.js')
  assert.deepEqual(pkg.dsh, { manifestVersion: 1, bundle: { patch: './cordis.patch.yml' }, capabilities: ['tools:register'] })
  assert.equal(pkg.engines.node, '>=24.9.0 <25 || >=26.13.1')
  assert.equal(pkg.engines.dsh, '>=0.3.0-rc.4 <0.4.0-0 || >=0.4.0-alpha.1 <0.5.0-0')
  assert.match(pkg.scripts.test, /node --test/)
  assert.equal(pkg.exports['.'], './index.js')
  assert.equal(pkg.exports['./lib/statement.mjs'], './lib/statement.mjs')
  assert.equal(pkg.exports['./lib/evidence.mjs'], './lib/evidence.mjs')
  assert.equal(pkg.exports['./package.json'], './package.json')
  assert.equal(pkg.exports['./locale/*.json'], './locale/*.json')
  assert.equal(pkg.exports['./icon'], './icon.svg')

  for (const file of [
    'index.js',
    'lib/statement.mjs',
    'lib/evidence.mjs',
    'cordis.patch.yml',
    'README.md',
    'LICENSE',
    '.gitignore',
    'icon.svg',
    'locale/en.json',
    'locale/zh.json',
    'tests/helpers.mjs',
    'tests/statement.test.mjs',
    'tests/plugin.test.mjs',
    'tests/evidence.test.mjs',
    'tests/cli-evidence.test.mjs',
  ]) {
    assert.ok(existsSync(fileURLToPath(new URL(file, root))), `${file} must exist`)
  }
  for (const file of ['index.js', 'lib', 'cordis.patch.yml', 'locale', 'icon.svg', 'README.md', 'LICENSE']) {
    assert.ok(pkg.files.includes(file), `package.json files must include ${file}`)
  }

  const patch = await readFile(new URL('cordis.patch.yml', root), 'utf8')
  assert.match(patch, /id: perrylink-fin-statement/)
  assert.match(patch, /name: dsh-fin-statement/)
  assert.match(patch, /config: \{\}/)

  const locales = [
    ['en', 'Financial statement tie-out'],
    ['zh', '三表勾稽底稿'],
  ]
  for (const [locale, expectedTitle] of locales) {
    const meta = JSON.parse(await readFile(new URL(`locale/${locale}.json`, root), 'utf8'))
    assert.equal(meta.meta.title, expectedTitle)
    assert.equal(typeof meta.meta.description, 'string')
    assert.ok(meta.meta.description.length > 20, `${locale} description must be meaningful`)
  }

  const icon = await readFile(new URL('icon.svg', root), 'utf8')
  assert.match(icon, /^<svg[^>]*viewBox="0 0 36 36"/)
  assert.ok(icon.length < 256 * 1024, 'icon must stay under 256 KiB')

  const readme = await readFile(new URL('README.md', root), 'utf8')
  const readmeEn = await readFile(new URL('README-en.md', root), 'utf8')
  const configDoc = await readFile(new URL('docs/configuration.md', root), 'utf8')
  for (const needle of [
    'not affiliated with DeepSeek',
    'fin_statement_check',
    'equityRollforward',
    'tolerance',
    'markdown',
    '仅算术勾稽，非审计或税务结论',
    '不做货币换算',
    'IFRS',
    '未知字段',
    '不验证输入数据真实性',
    '--evidence-out',
    'SHA-256',
  ]) {
    assert.ok(readme.includes(needle) || readmeEn.includes(needle), `README.md or README-en.md must mention ${needle}`)
  }
  for (const code of CHECK_CODES) {
    assert.ok(readme.includes(code) || configDoc.includes(code), `README.md or docs/configuration.md must document ${code}`)
  }
  assert.equal(DEFAULT_TOLERANCE, 1)
})
