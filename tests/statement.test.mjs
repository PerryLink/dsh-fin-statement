import assert from 'node:assert/strict'
import test from 'node:test'
import {
  CHECK_CODES,
  DEFAULT_TOLERANCE,
  DISCLAIMER,
  WORKPAPER_TITLE,
  checkStatements,
  evaluateChecks,
  formatAmount,
  normalizeOptions,
  renderWorkpaper,
  validateStatements,
} from '../lib/statement.mjs'
import {
  period2024,
  period2025,
  rollforward2025,
  singleStatements,
  singleStatementsWithRollforward,
  twoPeriodStatements,
} from './helpers.mjs'

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function codesOf(result) {
  return result.findings.map((finding) => finding.code)
}

function onlyFinding(result) {
  assert.equal(result.ok, true, `expected ok:true, got error: ${result.error}`)
  assert.equal(
    result.findings.length,
    1,
    `expected exactly one finding, got ${JSON.stringify(codesOf(result))}`,
  )
  return result.findings[0]
}

function countLines(markdown, predicate) {
  return markdown.split('\n').filter(predicate).length
}

function expectInvalid(statements, pattern, options) {
  let result
  assert.doesNotThrow(() => {
    result = checkStatements(statements, options)
  })
  assert.equal(result.ok, false, 'invalid input must yield ok:false')
  assert.equal(typeof result.error, 'string')
  assert.match(result.error, pattern)
  assert.equal('findings' in result, false, 'error result must not carry findings')
  assert.equal('summary' in result, false, 'error result must not carry summary')
  assert.equal('clean' in result, false, 'error result must not carry clean')
  assert.equal('markdown' in result, false, 'error result must not carry markdown')
  return result
}

// ---------------------------------------------------------------------------
// Valid statements and clean verdicts
// ---------------------------------------------------------------------------

test('valid single-period statements are clean and do not mutate input', () => {
  const input = singleStatements()
  const before = structuredClone(input)
  const result = checkStatements(input)

  assert.equal(result.ok, true)
  assert.equal(result.entity, '示例制造有限公司')
  assert.equal(result.currency, 'CNY')
  assert.equal(result.periodCount, 1)
  assert.deepEqual(result.findings, [])
  assert.deepEqual(result.summary, { errors: 0, warnings: 0 })
  assert.equal(result.clean, true)
  assert.equal(typeof result.markdown, 'string')
  assert.equal(DEFAULT_TOLERANCE, 1)
  assert.deepEqual(input, before, 'checkStatements must not mutate its input')
  assert.deepEqual(Object.keys(result), ['ok', 'entity', 'currency', 'periodCount', 'findings', 'summary', 'clean', 'markdown'])
})

test('valid single-period statements with equityRollforward are clean', () => {
  const result = checkStatements(singleStatementsWithRollforward())
  assert.equal(result.ok, true)
  assert.equal(result.clean, true)
  assert.deepEqual(result.findings, [])
  assert.deepEqual(result.summary, { errors: 0, warnings: 0 })
  assert.match(result.markdown, /共执行 14 项检查/)
})

test('valid multi-period statements are clean with and without equityRollforward', () => {
  const plain = checkStatements(twoPeriodStatements())
  assert.equal(plain.ok, true)
  assert.equal(plain.clean, true)
  assert.equal(plain.periodCount, 2)
  assert.deepEqual(plain.findings, [])

  const withRollforward = checkStatements(twoPeriodStatements({ withRollforward: true }))
  assert.equal(withRollforward.ok, true)
  assert.equal(withRollforward.clean, true)
  assert.deepEqual(withRollforward.findings, [])
  assert.match(withRollforward.markdown, /## 留存收益滚动表（equityRollforward → 最后一期 2025）/)
})

test('negative amounts are accepted when every equation ties', () => {
  const statements = {
    entity: '亏损示例',
    currency: 'CNY',
    periods: [{
      label: '2025',
      balanceSheet: {
        assets: { cash: 20, current: 30, nonCurrent: 70, total: 100 },
        liabilities: { current: 40, nonCurrent: 10, total: 50 },
        equity: { shareCapital: 100, retainedEarnings: -50, other: 0, total: 50 },
      },
      incomeStatement: {
        revenue: 100,
        cost: 140,
        operatingExpenses: 20,
        operatingProfit: -60,
        nonOperatingNet: 5,
        profitBeforeTax: -55,
        incomeTax: -5,
        netProfit: -50,
      },
      cashFlow: {
        operating: -30,
        investing: -20,
        financing: 10,
        netIncrease: -40,
        beginningCash: 60,
        endingCash: 20,
      },
    }],
  }
  const result = checkStatements(statements)
  assert.equal(result.ok, true)
  assert.equal(result.clean, true)
  assert.deepEqual(result.findings, [])
  assert.match(result.markdown, /\| 留存收益 \| balanceSheet\.equity\.retainedEarnings \| -50 \|/)
})

// ---------------------------------------------------------------------------
// Equation checks: each failure code is individually detectable
// ---------------------------------------------------------------------------

test('each balance-sheet and income-statement equation failure is detected as an error', () => {
  const cases = [
    {
      code: 'BS_ASSETS_TOTAL',
      mutate: (s) => { s.periods[0].balanceSheet.assets.current = 250 },
      expected: 1010,
      actual: 1060,
      difference: 50,
      mention: 'assets.total',
    },
    {
      code: 'BS_LIABILITIES_TOTAL',
      mutate: (s) => { s.periods[0].balanceSheet.liabilities.current = 110 },
      expected: 410,
      actual: 460,
      difference: 50,
      mention: 'liabilities.current',
    },
    {
      code: 'BS_EQUITY_TOTAL',
      mutate: (s) => { s.periods[0].balanceSheet.equity.other = 50 },
      expected: 650,
      actual: 600,
      difference: -50,
      mention: 'equity.other',
    },
    {
      code: 'BS_BALANCE',
      // Move nonCurrent and total together: assets.total still equals current + nonCurrent.
      mutate: (s) => {
        s.periods[0].balanceSheet.assets.nonCurrent = 810
        s.periods[0].balanceSheet.assets.total = 1110
      },
      expected: 1060,
      actual: 1110,
      difference: 50,
      mention: 'liabilities.total',
    },
    {
      code: 'IS_OPERATING_PROFIT',
      mutate: (s) => { s.periods[0].incomeStatement.revenue = 1250 },
      expected: 390,
      actual: 340,
      difference: -50,
      mention: 'operatingProfit',
    },
    {
      code: 'IS_PROFIT_BEFORE_TAX',
      mutate: (s) => { s.periods[0].incomeStatement.nonOperatingNet = 0 },
      expected: 340,
      actual: 330,
      difference: -10,
      mention: 'profitBeforeTax',
    },
    {
      code: 'IS_NET_PROFIT',
      mutate: (s) => { s.periods[0].incomeStatement.incomeTax = 60 },
      expected: 270,
      actual: 240,
      difference: -30,
      mention: 'netProfit',
    },
  ]

  for (const testCase of cases) {
    const statements = singleStatements()
    testCase.mutate(statements)
    const result = checkStatements(statements)
    const finding = onlyFinding(result)
    assert.equal(finding.code, testCase.code, testCase.code)
    assert.equal(finding.severity, 'error', testCase.code)
    assert.equal(finding.period, '2025', testCase.code)
    assert.equal(finding.expected, testCase.expected, testCase.code)
    assert.equal(finding.actual, testCase.actual, testCase.code)
    assert.equal(finding.difference, testCase.difference, testCase.code)
    assert.equal(finding.difference, finding.actual - finding.expected, testCase.code)
    assert.ok(finding.message.includes(testCase.mention), `${testCase.code} message must mention ${testCase.mention}`)
    assert.equal(result.ok, true, testCase.code)
    assert.equal(result.clean, false, testCase.code)
    assert.deepEqual(result.summary, { errors: 1, warnings: 0 }, testCase.code)
  }
})

test('each cash-flow equation failure is detected as an error', () => {
  const cases = [
    {
      code: 'CF_NET_INCREASE',
      mutate: (s) => { s.periods[0].cashFlow.operating = 180 },
      expected: 70,
      actual: 40,
      difference: -30,
      mention: 'netIncrease',
    },
    {
      code: 'CF_ENDING_CASH',
      mutate: (s) => { s.periods[0].cashFlow.beginningCash = 90 },
      expected: 130,
      actual: 140,
      difference: 10,
      mention: 'endingCash',
    },
    {
      code: 'CF_CASH_TIE',
      mutate: (s) => { s.periods[0].balanceSheet.assets.cash = 130 },
      expected: 130,
      actual: 140,
      difference: 10,
      mention: 'balanceSheet.assets.cash',
    },
  ]

  for (const testCase of cases) {
    const statements = singleStatements()
    testCase.mutate(statements)
    const result = checkStatements(statements)
    const finding = onlyFinding(result)
    assert.equal(finding.code, testCase.code, testCase.code)
    assert.equal(finding.severity, 'error', testCase.code)
    assert.equal(finding.period, '2025', testCase.code)
    assert.equal(finding.expected, testCase.expected, testCase.code)
    assert.equal(finding.actual, testCase.actual, testCase.code)
    assert.equal(finding.difference, testCase.difference, testCase.code)
    assert.equal(finding.difference, finding.actual - finding.expected, testCase.code)
    assert.ok(finding.message.includes(testCase.mention), `${testCase.code} message must mention ${testCase.mention}`)
    assert.equal(result.ok, true, testCase.code)
    assert.equal(result.clean, false, testCase.code)
    assert.deepEqual(result.summary, { errors: 1, warnings: 0 }, testCase.code)
    assert.match(result.markdown, new RegExp(`- \\*\\*\\[error\\] \`${testCase.code}\`\\*\\*`))
  }
})

test('cash above current assets is a warning, not an error', () => {
  const statements = singleStatements()
  statements.periods[0].balanceSheet.assets.current = 100
  statements.periods[0].balanceSheet.assets.nonCurrent = 960 // 100 + 960 = 1060 = total
  const result = checkStatements(statements)
  const finding = onlyFinding(result)

  assert.equal(finding.code, 'BS_CASH_EXCEEDS_CURRENT')
  assert.equal(finding.severity, 'warning')
  assert.equal(finding.period, '2025')
  assert.equal(finding.expected, 100)
  assert.equal(finding.actual, 140)
  assert.equal(finding.difference, 40)
  assert.equal(finding.difference, finding.actual - finding.expected)
  assert.match(finding.message, /assets\.cash/)
  assert.match(finding.message, /assets\.current/)
  assert.equal(result.ok, true)
  assert.equal(result.clean, false)
  assert.deepEqual(result.summary, { errors: 0, warnings: 1 })
  assert.match(result.markdown, /- \*\*\[warning\] `BS_CASH_EXCEEDS_CURRENT`\*\*/)
})

// ---------------------------------------------------------------------------
// Tolerance
// ---------------------------------------------------------------------------

test('tolerance overrides the default with an inclusive bound', () => {
  const statements = singleStatements()
  statements.periods[0].balanceSheet.assets.current = 250 // BS_ASSETS_TOTAL: expected 1010, actual 1060, diff +50

  const byDefault = checkStatements(statements)
  assert.deepEqual(codesOf(byDefault), ['BS_ASSETS_TOTAL'])
  assert.equal(byDefault.clean, false)

  const exact = checkStatements(statements, { tolerance: 50 })
  assert.equal(exact.ok, true)
  assert.equal(exact.clean, true)
  assert.deepEqual(exact.findings, [])
  assert.match(exact.markdown, /- 容差：50/)

  const below = checkStatements(statements, { tolerance: 49.9 })
  assert.deepEqual(codesOf(below), ['BS_ASSETS_TOTAL'])
  assert.equal(below.clean, false)

  const zero = checkStatements(statements, { tolerance: 0 })
  assert.deepEqual(codesOf(zero), ['BS_ASSETS_TOTAL'])
})

test('default tolerance 1 accepts a difference of 1 and rejects 1.0001', () => {
  const within = singleStatements()
  within.periods[0].balanceSheet.assets.total = 1061 // both BS_ASSETS_TOTAL and BS_BALANCE are off by +1
  const clean = checkStatements(within)
  assert.equal(clean.ok, true)
  assert.equal(clean.clean, true)
  assert.deepEqual(clean.findings, [])

  const outside = singleStatements()
  outside.periods[0].balanceSheet.assets.total = 1061.0001
  const bad = checkStatements(outside)
  assert.deepEqual(codesOf(bad), ['BS_ASSETS_TOTAL', 'BS_BALANCE'])
  assert.deepEqual(bad.summary, { errors: 2, warnings: 0 })
  assert.equal(bad.clean, false)
})

test('cash warning respects the tolerance boundary', () => {
  const statements = singleStatements()
  statements.periods[0].balanceSheet.assets.current = 139
  statements.periods[0].balanceSheet.assets.nonCurrent = 921 // 139 + 921 = 1060 = total
  // cash 140 exceeds current 139 by exactly 1.
  const byDefault = checkStatements(statements)
  assert.equal(byDefault.ok, true)
  assert.equal(byDefault.clean, true)
  assert.deepEqual(byDefault.findings, [])

  const strict = checkStatements(statements, { tolerance: 0 })
  const finding = onlyFinding(strict)
  assert.equal(finding.code, 'BS_CASH_EXCEEDS_CURRENT')
  assert.equal(finding.severity, 'warning')
  assert.equal(finding.difference, 1)
  assert.deepEqual(strict.summary, { errors: 0, warnings: 1 })
})

test('tolerance 0 tolerates binary floating-point noise but not real differences', () => {
  const decimals = {
    entity: '小数示例',
    currency: 'CNY',
    periods: [{
      label: '2025',
      balanceSheet: {
        assets: { cash: 0.3, current: 0.3, nonCurrent: 0, total: 0.3 },
        liabilities: { current: 0, nonCurrent: 0, total: 0 },
        equity: { shareCapital: 0, retainedEarnings: 0.3, other: 0, total: 0.3 },
      },
      incomeStatement: {
        revenue: 0.3,
        cost: 0.1,
        operatingExpenses: 0.2, // 0.3 - 0.1 - 0.2 === -5.55e-17, not exactly 0
        operatingProfit: 0,
        nonOperatingNet: 0,
        profitBeforeTax: 0,
        incomeTax: 0,
        netProfit: 0,
      },
      cashFlow: {
        operating: 0,
        investing: 0,
        financing: 0,
        netIncrease: 0,
        beginningCash: 0.3,
        endingCash: 0.3,
      },
    }],
  }

  const clean = checkStatements(decimals, { tolerance: 0 })
  assert.equal(clean.ok, true)
  assert.equal(clean.clean, true)
  assert.deepEqual(clean.findings, [])

  const realDifference = structuredClone(decimals)
  realDifference.periods[0].incomeStatement.operatingExpenses = 0.200001
  const noisy = checkStatements(realDifference, { tolerance: 0 })
  assert.deepEqual(codesOf(noisy), ['IS_OPERATING_PROFIT'])
  assert.equal(noisy.clean, false)
})

// ---------------------------------------------------------------------------
// Multi-period cash continuity
// ---------------------------------------------------------------------------

test('multi-period cash continuity links previous ending cash to current beginning cash', () => {
  const clean = checkStatements(twoPeriodStatements())
  assert.equal(clean.ok, true)
  assert.equal(clean.clean, true)
  assert.equal(clean.periodCount, 2)
  assert.deepEqual(clean.findings, [])

  // Isolated CF_LINK failure: 2024 ending cash 90, 2025 beginning cash 100.
  const statements = twoPeriodStatements()
  const period2024Input = statements.periods[0]
  period2024Input.cashFlow.financing = 10
  period2024Input.cashFlow.netIncrease = 90
  period2024Input.cashFlow.endingCash = 90
  period2024Input.balanceSheet.assets.cash = 90

  const result = checkStatements(statements)
  const finding = onlyFinding(result)
  assert.equal(finding.code, 'CF_LINK')
  assert.equal(finding.severity, 'error')
  assert.equal(finding.period, '2025')
  assert.equal(finding.expected, 90)
  assert.equal(finding.actual, 100)
  assert.equal(finding.difference, 10)
  assert.equal(finding.difference, finding.actual - finding.expected)
  assert.match(finding.message, /2024/)
  assert.match(finding.message, /2025/)
  assert.match(finding.message, /cashFlow\.endingCash/)
  assert.match(finding.message, /cashFlow\.beginningCash/)
})

test('three-period statements check every adjacent link and attach rollforward to the last period', () => {
  const statements = twoPeriodStatements({ withRollforward: true })
  statements.periods.push({
    label: '2026',
    balanceSheet: {
      assets: { cash: 210, current: 380, nonCurrent: 850, total: 1230 },
      liabilities: { current: 180, nonCurrent: 320, total: 500 },
      equity: { shareCapital: 200, retainedEarnings: 530, other: 0, total: 730 },
    },
    incomeStatement: {
      revenue: 1400,
      cost: 800,
      operatingExpenses: 180,
      operatingProfit: 420,
      nonOperatingNet: 0,
      profitBeforeTax: 420,
      incomeTax: 110,
      netProfit: 310,
    },
    cashFlow: {
      operating: 170,
      investing: -90,
      financing: -10,
      netIncrease: 70,
      beginningCash: 140,
      endingCash: 210,
    },
  })
  statements.equityRollforward = {
    beginningRetainedEarnings: 400,
    netProfit: 310,
    dividends: 180,
    otherAppropriations: 0,
    endingRetainedEarnings: 530,
  }

  const clean = checkStatements(statements)
  assert.equal(clean.ok, true)
  assert.equal(clean.clean, true)
  assert.equal(clean.periodCount, 3)
  assert.deepEqual(clean.findings, [])
  assert.match(clean.markdown, /共执行 38 项检查/)
  assert.match(clean.markdown, /equityRollforward → 最后一期 2026/)

  // Break only the 2025 -> 2026 link: both findings belong to 2026.
  statements.periods[2].cashFlow.beginningCash = 150
  const broken = checkStatements(statements)
  assert.deepEqual(codesOf(broken), ['CF_ENDING_CASH', 'CF_LINK'])
  assert.deepEqual(broken.findings.map((finding) => finding.period), ['2026', '2026'])
  assert.equal(broken.findings[1].expected, 140)
  assert.equal(broken.findings[1].actual, 150)
  assert.equal(broken.findings[1].difference, 10)
})

test('tolerance applies to cross-period cash continuity', () => {
  const statements = twoPeriodStatements()
  statements.periods[1].cashFlow.beginningCash = 110 // breaks CF_ENDING_CASH (-10) and CF_LINK (+10)

  const strict = checkStatements(statements)
  assert.deepEqual(codesOf(strict), ['CF_ENDING_CASH', 'CF_LINK'])
  assert.deepEqual(strict.summary, { errors: 2, warnings: 0 })

  const loose = checkStatements(statements, { tolerance: 10 })
  assert.equal(loose.ok, true)
  assert.equal(loose.clean, true)
  assert.deepEqual(loose.findings, [])
})

// ---------------------------------------------------------------------------
// Equity rollforward
// ---------------------------------------------------------------------------

test('equityRollforward arithmetic failure is isolated and attached to the last period', () => {
  const statements = singleStatementsWithRollforward()
  statements.equityRollforward.dividends = 60 // 200 + 240 - 60 = 380 vs ending 400
  const result = checkStatements(statements)
  const finding = onlyFinding(result)
  assert.equal(finding.code, 'EQ_ROLLFORWARD')
  assert.equal(finding.severity, 'error')
  assert.equal(finding.period, '2025')
  assert.equal(finding.expected, 380)
  assert.equal(finding.actual, 400)
  assert.equal(finding.difference, 20)
  assert.match(finding.message, /equityRollforward\.endingRetainedEarnings/)
})

test('equityRollforward net profit must match the last period income statement', () => {
  const single = singleStatementsWithRollforward()
  single.equityRollforward.netProfit = 260
  single.equityRollforward.dividends = 60 // keeps 200 + 260 - 60 = 400 arithmetic valid
  const singleResult = checkStatements(single)
  const singleFinding = onlyFinding(singleResult)
  assert.equal(singleFinding.code, 'EQ_ROLLFORWARD_NET_PROFIT')
  assert.equal(singleFinding.period, '2025')
  assert.equal(singleFinding.expected, 240)
  assert.equal(singleFinding.actual, 260)
  assert.equal(singleFinding.difference, 20)

  // Multi-period: 200 matches 2024 net profit but the rollforward covers 2025 (240).
  const multi = twoPeriodStatements({ withRollforward: true })
  multi.equityRollforward.netProfit = 200
  multi.equityRollforward.dividends = 0 // 200 + 200 - 0 = 400 keeps arithmetic valid
  const multiResult = checkStatements(multi)
  const multiFinding = onlyFinding(multiResult)
  assert.equal(multiFinding.code, 'EQ_ROLLFORWARD_NET_PROFIT')
  assert.equal(multiFinding.period, '2025')
  assert.equal(multiFinding.expected, 240)
  assert.equal(multiFinding.actual, 200)
  assert.equal(multiFinding.difference, -40)
  assert.match(multiFinding.message, /最后一期（2025）/)
})

test('equityRollforward ending retained earnings must match the last balance sheet', () => {
  const statements = singleStatementsWithRollforward()
  statements.equityRollforward.endingRetainedEarnings = 410
  statements.equityRollforward.otherAppropriations = -10 // 200 + 240 - 40 + 10 = 410 keeps arithmetic valid
  const result = checkStatements(statements)
  const finding = onlyFinding(result)
  assert.equal(finding.code, 'EQ_ROLLFORWARD_RETAINED_EARNINGS')
  assert.equal(finding.severity, 'error')
  assert.equal(finding.period, '2025')
  assert.equal(finding.expected, 400)
  assert.equal(finding.actual, 410)
  assert.equal(finding.difference, 10)
  assert.match(finding.message, /最后一期（2025）/)
})

test('equityRollforward is skipped when omitted or null', () => {
  const omitted = checkStatements(twoPeriodStatements())
  assert.equal(omitted.clean, true)
  assert.equal(omitted.markdown.includes('留存收益滚动表'), false)

  const nulled = singleStatements()
  nulled.equityRollforward = null
  const result = checkStatements(nulled)
  assert.equal(result.ok, true)
  assert.equal(result.clean, true)
  assert.equal(result.markdown.includes('留存收益滚动表'), false)
})

// ---------------------------------------------------------------------------
// Input validation
// ---------------------------------------------------------------------------

test('invalid statements shape returns ok:false with a path-qualified error', () => {
  expectInvalid(undefined, /statements 必须为对象（实际类型：undefined）/)
  expectInvalid(null, /statements 必须为对象（实际类型：null）/)
  expectInvalid([], /statements 必须为对象（实际类型：array）/)
  expectInvalid('x', /statements 必须为对象（实际类型：string）/)
  expectInvalid(5, /statements 必须为对象（实际类型：number）/)
  expectInvalid({}, /statements\.periods 缺失/)
  expectInvalid({ periods: [] }, /statements\.periods 不能为空数组/)
  expectInvalid({ periods: '2025' }, /statements\.periods 必须为非空数组（实际类型：string）/)
  expectInvalid({ periods: [null] }, /statements\.periods\[0\] 必须为对象（实际类型：null）/)
  expectInvalid({ periods: ['2025'] }, /statements\.periods\[0\] 必须为对象（实际类型：string）/)
})

test('missing fields are reported with their exact path', () => {
  const cases = [
    [(p) => { delete p.label }, /periods\[0\]\.label 缺失/],
    [(p) => { delete p.balanceSheet }, /periods\[0\]\.balanceSheet 缺失/],
    [(p) => { delete p.balanceSheet.assets }, /periods\[0\]\.balanceSheet\.assets 缺失/],
    [(p) => { delete p.balanceSheet.assets.cash }, /periods\[0\]\.balanceSheet\.assets\.cash 缺失/],
    [(p) => { delete p.balanceSheet.liabilities.total }, /balanceSheet\.liabilities\.total 缺失/],
    [(p) => { delete p.balanceSheet.equity.other }, /balanceSheet\.equity\.other 缺失/],
    [(p) => { delete p.incomeStatement }, /periods\[0\]\.incomeStatement 缺失/],
    [(p) => { delete p.incomeStatement.netProfit }, /incomeStatement\.netProfit 缺失/],
    [(p) => { delete p.cashFlow }, /periods\[0\]\.cashFlow 缺失/],
    [(p) => { delete p.cashFlow.endingCash }, /cashFlow\.endingCash 缺失/],
  ]
  for (const [mutate, pattern] of cases) {
    const statements = singleStatements()
    mutate(statements.periods[0])
    expectInvalid(statements, pattern)
  }
})

test('non-number and non-finite numeric fields are rejected', () => {
  const cases = [
    [(s) => { s.periods[0].balanceSheet.assets.cash = '140' }, /balanceSheet\.assets\.cash 必须为有限数值（实际类型：string）/],
    [(s) => { s.periods[0].balanceSheet.assets.total = null }, /balanceSheet\.assets\.total 必须为有限数值（实际类型：null）/],
    [(s) => { s.periods[0].incomeStatement.revenue = true }, /incomeStatement\.revenue 必须为有限数值（实际类型：boolean）/],
    [(s) => { s.periods[0].incomeStatement.cost = Number.NaN }, /incomeStatement\.cost 必须为有限数值（实际类型：number）/],
    [(s) => { s.periods[0].cashFlow.investing = Number.POSITIVE_INFINITY }, /cashFlow\.investing 必须为有限数值（实际类型：number）/],
    [(s) => { s.periods[0].cashFlow.operating = {} }, /cashFlow\.operating 必须为有限数值（实际类型：object）/],
    [(s) => { s.periods[0].balanceSheet.equity.other = [] }, /balanceSheet\.equity\.other 必须为有限数值（实际类型：array）/],
  ]
  for (const [mutate, pattern] of cases) {
    const statements = singleStatements()
    mutate(statements)
    expectInvalid(statements, pattern)
  }
})

test('label, entity, currency and rollforward field validation', () => {
  for (const [label, pattern] of [
    ['', /periods\[0\]\.label 不能为空字符串/],
    ['   ', /periods\[0\]\.label 不能为空字符串/],
    [2025, /periods\[0\]\.label 必须为非空字符串（实际类型：number）/],
    [null, /periods\[0\]\.label 必须为非空字符串（实际类型：null）/],
  ]) {
    const statements = singleStatements()
    statements.periods[0].label = label
    expectInvalid(statements, pattern)
  }

  const badEntity = singleStatements()
  badEntity.entity = 123
  expectInvalid(badEntity, /statements\.entity 必须为字符串（实际类型：number）/)

  const badCurrency = singleStatements()
  badCurrency.currency = []
  expectInvalid(badCurrency, /statements\.currency 必须为字符串（实际类型：array）/)

  const rollforwardNotObject = singleStatements()
  rollforwardNotObject.equityRollforward = 'x'
  expectInvalid(rollforwardNotObject, /statements\.equityRollforward 必须为对象（实际类型：string）/)

  const rollforwardMissing = singleStatements()
  rollforwardMissing.equityRollforward = rollforward2025()
  delete rollforwardMissing.equityRollforward.endingRetainedEarnings
  expectInvalid(rollforwardMissing, /statements\.equityRollforward\.endingRetainedEarnings 缺失/)

  const rollforwardNonNumber = singleStatements()
  rollforwardNonNumber.equityRollforward = rollforward2025()
  rollforwardNonNumber.equityRollforward.netProfit = '240'
  expectInvalid(rollforwardNonNumber, /statements\.equityRollforward\.netProfit 必须为有限数值（实际类型：string）/)
})

test('numbers whose magnitude could overflow sums are rejected', () => {
  const statements = singleStatements()
  statements.periods[0].balanceSheet.assets.total = 1e301
  expectInvalid(statements, /balanceSheet\.assets\.total 绝对值超过 1e300/)
})

test('multiple validation errors are collected and bounded', () => {
  const statements = singleStatements()
  delete statements.periods[0].incomeStatement.netProfit
  delete statements.periods[0].cashFlow.endingCash
  const error = expectInvalid(statements, /incomeStatement\.netProfit 缺失/).error
  assert.match(error, /cashFlow\.endingCash 缺失/)

  const many = {
    periods: [{
      label: '2025',
      balanceSheet: {},
      incomeStatement: {},
      cashFlow: {},
    }],
  }
  const manyError = expectInvalid(many, /输入无效/).error
  assert.match(manyError, /另有 \d+ 项错误/)
  assert.ok(manyError.length < 2000, 'error text must stay bounded')
})

test('unknown fields are allowed and ignored; null optional fields behave as absent', () => {
  const statements = singleStatements()
  statements.extraTop = { ignored: true }
  statements.cashFlowNotes = { depreciation: 50 }
  statements.periods[0].extraPeriod = 'ignored'
  statements.periods[0].balanceSheet.assets.extra = 999
  statements.periods[0].incomeStatement.notes = 'ignored'
  statements.periods[0].cashFlow.supplemental = { ignored: true }
  const result = checkStatements(statements)
  assert.equal(result.ok, true)
  assert.equal(result.clean, true)
  assert.deepEqual(Object.keys(result), ['ok', 'entity', 'currency', 'periodCount', 'findings', 'summary', 'clean', 'markdown'])

  const noMetadata = checkStatements({
    entity: null,
    currency: null,
    periods: [period2025()],
    equityRollforward: null,
  })
  assert.equal(noMetadata.ok, true)
  assert.equal(noMetadata.entity, '')
  assert.equal(noMetadata.currency, '')
  assert.equal(noMetadata.clean, true)
  assert.equal(noMetadata.markdown.includes('（未提供）'), true)
  assert.equal(noMetadata.markdown.includes('留存收益滚动表'), false)
  assert.equal('equityRollforward' in noMetadata, false)
})

// ---------------------------------------------------------------------------
// Options, format and library surface
// ---------------------------------------------------------------------------

test('format=json omits markdown; invalid options are rejected', () => {
  const json = checkStatements(singleStatements(), { format: 'json' })
  assert.equal(json.ok, true)
  assert.equal(json.clean, true)
  assert.equal('markdown' in json, false)
  assert.deepEqual(JSON.parse(JSON.stringify(json)), json)

  expectInvalid(singleStatements(), /format 必须为 markdown 或 json/, { format: 'xml' })
  expectInvalid(singleStatements(), /tolerance 必须为非负有限数值/, { tolerance: -1 })
  expectInvalid(singleStatements(), /tolerance 必须为非负有限数值/, { tolerance: Number.NaN })
  expectInvalid(singleStatements(), /tolerance 必须为非负有限数值/, { tolerance: Number.POSITIVE_INFINITY })
  expectInvalid(singleStatements(), /tolerance 必须为非负有限数值/, { tolerance: '1' })
  expectInvalid(singleStatements(), /tolerance 必须为非负有限数值/, { tolerance: true })

  const nulls = checkStatements(singleStatements(), { tolerance: null, format: null })
  assert.equal(nulls.ok, true)
  assert.equal(typeof nulls.markdown, 'string')

  assert.deepEqual(normalizeOptions(), { ok: true, tolerance: 1, format: 'markdown' })
  assert.deepEqual(normalizeOptions({ tolerance: 0, format: 'json' }), { ok: true, tolerance: 0, format: 'json' })
  assert.equal(normalizeOptions({ tolerance: -0.5 }).ok, false)
})

test('validateStatements normalizes numbers and trims metadata', () => {
  const statements = singleStatements()
  statements.entity = '  示例  '
  statements.currency = ' CNY '
  statements.periods[0].label = ' 2025 '
  statements.periods[0].balanceSheet.assets.cash = -0
  const validation = validateStatements(statements)
  assert.equal(validation.ok, true)
  assert.equal(validation.model.entity, '示例')
  assert.equal(validation.model.currency, 'CNY')
  assert.equal(validation.model.periods[0].label, '2025')
  assert.ok(Object.is(validation.model.periods[0].balanceSheet.assets.cash, 0))
  assert.equal(validation.model.equityRollforward, null)
})

test('evaluateChecks reports check counts and renderWorkpaper can stand alone', () => {
  const single = validateStatements(singleStatements())
  const singleEvaluation = evaluateChecks(single.model, { tolerance: 1 })
  assert.equal(singleEvaluation.totalChecks, 11)
  assert.equal(singleEvaluation.clean, true)
  assert.deepEqual(singleEvaluation.summary, { errors: 0, warnings: 0 })

  const withRollforward = validateStatements(singleStatementsWithRollforward())
  assert.equal(evaluateChecks(withRollforward.model).totalChecks, 14)

  const two = validateStatements(twoPeriodStatements())
  assert.equal(evaluateChecks(two.model).totalChecks, 23)

  const markdown = renderWorkpaper(single.model, singleEvaluation, { tolerance: 1 })
  assert.match(markdown, /共执行 11 项检查/)
  assert.ok(markdown.includes(DISCLAIMER))
})

test('CHECK_CODES covers every documented code exactly once', () => {
  assert.equal(CHECK_CODES.length, 15)
  assert.equal(new Set(CHECK_CODES).size, 15)
  assert.deepEqual(CHECK_CODES, [
    'BS_ASSETS_TOTAL',
    'BS_CASH_EXCEEDS_CURRENT',
    'BS_LIABILITIES_TOTAL',
    'BS_EQUITY_TOTAL',
    'BS_BALANCE',
    'IS_OPERATING_PROFIT',
    'IS_PROFIT_BEFORE_TAX',
    'IS_NET_PROFIT',
    'CF_NET_INCREASE',
    'CF_ENDING_CASH',
    'CF_CASH_TIE',
    'CF_LINK',
    'EQ_ROLLFORWARD',
    'EQ_ROLLFORWARD_NET_PROFIT',
    'EQ_ROLLFORWARD_RETAINED_EARNINGS',
  ])
})

test('formatAmount groups digits deterministically without locale', () => {
  assert.equal(formatAmount(0), '0')
  assert.equal(formatAmount(-0), '0')
  assert.equal(formatAmount(1060), '1,060')
  assert.equal(formatAmount(-1234567.5), '-1,234,567.5')
  assert.equal(formatAmount(0.3), '0.3')
  assert.equal(formatAmount(1e301), '1e+301')
})

// ---------------------------------------------------------------------------
// Workpaper Markdown
// ---------------------------------------------------------------------------

test('workpaper Markdown has one table per period, a failure list and the disclaimer', () => {
  const clean = checkStatements(singleStatementsWithRollforward())
  const markdown = clean.markdown

  assert.ok(markdown.startsWith(`# ${WORKPAPER_TITLE}\n`))
  assert.ok(markdown.includes(DISCLAIMER))
  assert.ok(markdown.includes('仅算术勾稽，不是审计意见/税务结论'))
  assert.match(markdown, /- 主体：示例制造有限公司/)
  assert.match(markdown, /- 币种：CNY/)
  assert.match(markdown, /- 期间：2025（共 1 期）/)
  assert.match(markdown, /- 容差：1/)
  assert.match(markdown, /- 结论：\*\*clean\*\*（errors 0，warnings 0；共执行 14 项检查，全部通过）/)
  assert.match(markdown, /### 期间 2025/)
  assert.match(markdown, /\| 报表 \| 项目 \| 字段 \| 金额 \|/)
  assert.equal(countLines(markdown, (line) => line.startsWith('| 资产负债表 |')), 11)
  assert.equal(countLines(markdown, (line) => line.startsWith('| 利润表 |')), 8)
  assert.equal(countLines(markdown, (line) => line.startsWith('| 现金流量表 |')), 6)
  assert.match(markdown, /## 留存收益滚动表（equityRollforward → 最后一期 2025）/)
  assert.equal(countLines(markdown, (line) => line.includes('| equityRollforward.')), 5)
  assert.match(markdown, /## 失败项/)
  assert.match(markdown, /未发现勾稽差异/)
  assert.match(markdown, /## 声明与局限/)
  assert.match(markdown, /不做货币换算/)
  assert.match(markdown, /IFRS/)
  assert.match(markdown, /未检查项/)
})

test('two-period workpaper renders one table per period', () => {
  const markdown = checkStatements(twoPeriodStatements({ withRollforward: true })).markdown
  assert.match(markdown, /### 期间 2024/)
  assert.match(markdown, /### 期间 2025/)
  assert.match(markdown, /- 期间：2024、2025（共 2 期）/)
  assert.equal(countLines(markdown, (line) => line.startsWith('| 资产负债表 |')), 22)
  assert.equal(countLines(markdown, (line) => line.startsWith('| 利润表 |')), 16)
  assert.equal(countLines(markdown, (line) => line.startsWith('| 现金流量表 |')), 12)
  assert.match(markdown, /共执行 26 项检查/)
})

test('failing workpaper lists each failed item with code, period, difference and tolerance', () => {
  const statements = singleStatementsWithRollforward()
  statements.periods[0].balanceSheet.assets.current = 250 // BS_ASSETS_TOTAL: +50
  statements.equityRollforward.dividends = 60 // EQ_ROLLFORWARD: +20
  const result = checkStatements(statements)

  assert.equal(result.ok, true)
  assert.equal(result.clean, false)
  assert.deepEqual(codesOf(result), ['BS_ASSETS_TOTAL', 'EQ_ROLLFORWARD'])
  assert.deepEqual(result.summary, { errors: 2, warnings: 0 })

  const markdown = result.markdown
  assert.match(markdown, /- 结论：\*\*不干净\*\*（errors 2，warnings 0；共执行 14 项检查）/)
  assert.match(markdown, /## 失败项/)
  assert.match(markdown, /共 2 项（error 2，warning 0）/)
  assert.match(markdown, /- \*\*\[error\] `BS_ASSETS_TOTAL`\*\*（期间 2025）：/)
  assert.match(markdown, /- \*\*\[error\] `EQ_ROLLFORWARD`\*\*（期间 2025）：/)
  assert.match(markdown, /差异 \+50（容差 1）/)
  assert.match(markdown, /差异 \+20（容差 1）/)
  assert.equal(countLines(markdown, (line) => line.startsWith('- **[error]')), 2)
  assert.match(markdown, /未检查项/)
})

test('warning-only results are not clean and appear in the failed-item list', () => {
  const statements = singleStatements()
  statements.periods[0].balanceSheet.assets.current = 100
  statements.periods[0].balanceSheet.assets.nonCurrent = 960
  const result = checkStatements(statements)
  assert.equal(result.ok, true)
  assert.equal(result.clean, false)
  assert.deepEqual(result.summary, { errors: 0, warnings: 1 })
  assert.match(result.markdown, /- 结论：\*\*不干净\*\*（errors 0，warnings 1；共执行 11 项检查）/)
  assert.match(result.markdown, /- \*\*\[warning\] `BS_CASH_EXCEEDS_CURRENT`\*\*（期间 2025）：/)
})

test('markdown keeps entity, currency and label on a single line', () => {
  const statements = singleStatements()
  statements.entity = 'ACME\nCorp'
  statements.currency = 'CNY\nUSD'
  statements.periods[0].label = '2025\nA'
  const result = checkStatements(statements)
  assert.equal(result.ok, true)
  const markdown = result.markdown
  assert.match(markdown, /- 主体：ACME Corp/)
  assert.match(markdown, /- 币种：CNY USD/)
  assert.match(markdown, /### 期间 2025 A/)
  assert.match(markdown, /- 期间：2025 A（共 1 期）/)
})

test('workpaper marks omitted entity and currency as 未提供', () => {
  const markdown = checkStatements({ periods: [period2025()] }).markdown
  assert.match(markdown, /- 主体：（未提供）/)
  assert.match(markdown, /- 币种：（未提供）/)
})
