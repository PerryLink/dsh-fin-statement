/**
 * dsh-fin-statement — deterministic three-statement tie-out and workpaper.
 *
 * Pure, dependency-free library shared by the `fin_statement_check` tool and
 * direct embedders. No I/O, no network, no model calls: the same input always
 * produces the same findings and the same workpaper.
 *
 * Conventions:
 * - `difference = actual - expected` on every finding.
 * - Equation checks fail when `|difference|` exceeds `tolerance` plus a small
 *   floating-point slack (`64 * Number.EPSILON * max(1, |expected|, |actual|)`);
 *   the cash-in-current warning fires when `cash - current` exceeds that bound.
 * - `ok: true` means the input was valid and the checks ran; `clean` means no
 *   error and no warning finding exists (`ok` is not a tie-out verdict).
 * - `equityRollforward` is treated as covering the last period in `periods`.
 * - Unknown input fields are allowed and ignored (documented policy).
 * - Invalid input returns `{ ok: false, error }`; nothing is thrown to the host.
 */

export const DEFAULT_TOLERANCE = 1
export const FLOAT_REL_EPSILON = Number.EPSILON * 64
export const MAX_MAGNITUDE = 1e300
export const DISCLAIMER = '仅算术勾稽，不是审计意见/税务结论'
export const WORKPAPER_TITLE = '三表勾稽工作底稿'

/** Every finding code this MVP can emit, in evaluation order. */
export const CHECK_CODES = Object.freeze([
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

const MAX_VALIDATION_ERRORS = 12

const BALANCE_SHEET_FIELDS = Object.freeze({
  assets: Object.freeze(['cash', 'current', 'nonCurrent', 'total']),
  liabilities: Object.freeze(['current', 'nonCurrent', 'total']),
  equity: Object.freeze(['shareCapital', 'retainedEarnings', 'other', 'total']),
})
const INCOME_STATEMENT_FIELDS = Object.freeze([
  'revenue',
  'cost',
  'operatingExpenses',
  'operatingProfit',
  'nonOperatingNet',
  'profitBeforeTax',
  'incomeTax',
  'netProfit',
])
const CASH_FLOW_FIELDS = Object.freeze([
  'operating',
  'investing',
  'financing',
  'netIncrease',
  'beginningCash',
  'endingCash',
])
const ROLLFORWARD_FIELDS = Object.freeze([
  'beginningRetainedEarnings',
  'netProfit',
  'dividends',
  'otherAppropriations',
  'endingRetainedEarnings',
])

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function describeType(value) {
  if (value === null) return 'null'
  if (Array.isArray(value)) return 'array'
  return typeof value
}

function isFiniteNumber(value) {
  return typeof value === 'number' && Number.isFinite(value)
}

function hasRollforward(model) {
  return model.equityRollforward !== null && model.equityRollforward !== undefined
}

/** Normalize -0 to 0; DSH rejects -0 in JSON tool output. */
function cleanZero(value) {
  return Object.is(value, -0) ? 0 : value
}

function errorText(errors) {
  const shown = errors.slice(0, MAX_VALIDATION_ERRORS)
  const rest = errors.length - shown.length
  return `输入无效：${shown.join('；')}${rest > 0 ? `；另有 ${rest} 项错误` : ''}`
}

// ---------------------------------------------------------------------------
// Formatting (deterministic, locale-independent)
// ---------------------------------------------------------------------------

/** Format a number for Markdown/messages: comma grouping, no locale, no precision loss. */
export function formatAmount(value) {
  if (!isFiniteNumber(value)) return String(value)
  const normalized = cleanZero(value)
  const text = String(normalized)
  if (/[eE]/.test(text)) return text
  const negative = text.startsWith('-')
  const body = negative ? text.slice(1) : text
  const dot = body.indexOf('.')
  const integer = dot === -1 ? body : body.slice(0, dot)
  const fraction = dot === -1 ? '' : body.slice(dot)
  const grouped = integer.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return `${negative ? '-' : ''}${grouped}${fraction}`
}

function formatSigned(value) {
  const normalized = cleanZero(value)
  return normalized > 0 ? `+${formatAmount(normalized)}` : formatAmount(normalized)
}

function oneLine(text) {
  return String(text).replace(/\r\n|\r|\n/g, ' ')
}

// ---------------------------------------------------------------------------
// Validation and normalization
// ---------------------------------------------------------------------------

function readOptionalString(source, key, errors) {
  const value = source[key]
  if (value === undefined || value === null) return ''
  if (typeof value !== 'string') {
    errors.push(`statements.${key} 必须为字符串（实际类型：${describeType(value)}）`)
    return ''
  }
  return value.trim()
}

function readObject(source, key, base, errors) {
  const path = `${base}.${key}`
  if (!Object.hasOwn(source, key) || source[key] === undefined) {
    errors.push(`${path} 缺失`)
    return undefined
  }
  if (!isObject(source[key])) {
    errors.push(`${path} 必须为对象（实际类型：${describeType(source[key])}）`)
    return undefined
  }
  return source[key]
}

function readNumber(source, key, base, errors) {
  const path = `${base}.${key}`
  if (!Object.hasOwn(source, key) || source[key] === undefined) {
    errors.push(`${path} 缺失`)
    return 0
  }
  const value = source[key]
  if (!isFiniteNumber(value)) {
    errors.push(`${path} 必须为有限数值（实际类型：${describeType(value)}）`)
    return 0
  }
  if (Math.abs(value) > MAX_MAGNITUDE) {
    errors.push(`${path} 绝对值超过 1e300（避免计算溢出）`)
    return 0
  }
  return cleanZero(value)
}

function collectFields(source, fields, base, errors) {
  const out = {}
  for (const field of fields) out[field] = readNumber(source, field, base, errors)
  return out
}

function validatePeriod(period, index, errors) {
  const base = `statements.periods[${index}]`
  if (!isObject(period)) {
    errors.push(`${base} 必须为对象（实际类型：${describeType(period)}）`)
    return { label: '', balanceSheet: null, incomeStatement: null, cashFlow: null }
  }

  let label = ''
  if (!Object.hasOwn(period, 'label') || period.label === undefined) {
    errors.push(`${base}.label 缺失`)
  } else if (typeof period.label !== 'string') {
    errors.push(`${base}.label 必须为非空字符串（实际类型：${describeType(period.label)}）`)
  } else if (period.label.trim() === '') {
    errors.push(`${base}.label 不能为空字符串`)
  } else {
    label = period.label.trim()
  }

  let balanceSheet = null
  const rawBalanceSheet = readObject(period, 'balanceSheet', base, errors)
  if (rawBalanceSheet !== undefined) {
    const bsBase = `${base}.balanceSheet`
    const assets = readObject(rawBalanceSheet, 'assets', bsBase, errors)
    const liabilities = readObject(rawBalanceSheet, 'liabilities', bsBase, errors)
    const equity = readObject(rawBalanceSheet, 'equity', bsBase, errors)
    balanceSheet = {
      assets: assets === undefined
        ? null
        : collectFields(assets, BALANCE_SHEET_FIELDS.assets, `${bsBase}.assets`, errors),
      liabilities: liabilities === undefined
        ? null
        : collectFields(liabilities, BALANCE_SHEET_FIELDS.liabilities, `${bsBase}.liabilities`, errors),
      equity: equity === undefined
        ? null
        : collectFields(equity, BALANCE_SHEET_FIELDS.equity, `${bsBase}.equity`, errors),
    }
  }

  const rawIncome = readObject(period, 'incomeStatement', base, errors)
  const incomeStatement = rawIncome === undefined
    ? null
    : collectFields(rawIncome, INCOME_STATEMENT_FIELDS, `${base}.incomeStatement`, errors)

  const rawCashFlow = readObject(period, 'cashFlow', base, errors)
  const cashFlow = rawCashFlow === undefined
    ? null
    : collectFields(rawCashFlow, CASH_FLOW_FIELDS, `${base}.cashFlow`, errors)

  return { label, balanceSheet, incomeStatement, cashFlow }
}

/**
 * Validate an input `statements` object and normalize numbers (-0 -> 0, trimmed
 * metadata). Returns `{ ok: true, model }` or `{ ok: false, error }`.
 * Unknown fields at any level are ignored.
 */
export function validateStatements(statements) {
  const errors = []
  if (!isObject(statements)) {
    return {
      ok: false,
      error: errorText([`statements 必须为对象（实际类型：${describeType(statements)}）`]),
    }
  }

  const entity = readOptionalString(statements, 'entity', errors)
  const currency = readOptionalString(statements, 'currency', errors)

  const periods = []
  if (!Object.hasOwn(statements, 'periods') || statements.periods === undefined) {
    errors.push('statements.periods 缺失')
  } else if (!Array.isArray(statements.periods)) {
    errors.push(`statements.periods 必须为非空数组（实际类型：${describeType(statements.periods)}）`)
  } else if (statements.periods.length === 0) {
    errors.push('statements.periods 不能为空数组（至少 1 期）')
  } else {
    for (let index = 0; index < statements.periods.length; index += 1) {
      periods.push(validatePeriod(statements.periods[index], index, errors))
    }
  }

  let equityRollforward = null
  const rawRollforward = statements.equityRollforward
  if (rawRollforward !== undefined && rawRollforward !== null) {
    const base = 'statements.equityRollforward'
    if (!isObject(rawRollforward)) {
      errors.push(`${base} 必须为对象（实际类型：${describeType(rawRollforward)}）`)
    } else {
      equityRollforward = collectFields(rawRollforward, ROLLFORWARD_FIELDS, base, errors)
    }
  }

  if (errors.length > 0) return { ok: false, error: errorText(errors) }
  return { ok: true, model: { entity, currency, periods, equityRollforward } }
}

/**
 * Validate/normalize tool options: `tolerance` (non-negative finite number,
 * default 1) and `format` (`markdown` default or `json`). `undefined`/`null`
 * select the defaults.
 */
export function normalizeOptions(options = {}) {
  const errors = []
  const source = isObject(options) ? options : {}

  let tolerance = DEFAULT_TOLERANCE
  const rawTolerance = source.tolerance
  if (rawTolerance !== undefined && rawTolerance !== null) {
    if (!isFiniteNumber(rawTolerance) || rawTolerance < 0) {
      errors.push('tolerance 必须为非负有限数值')
    } else {
      tolerance = cleanZero(rawTolerance)
    }
  }

  let format = 'markdown'
  const rawFormat = source.format
  if (rawFormat !== undefined && rawFormat !== null) {
    if (rawFormat !== 'markdown' && rawFormat !== 'json') {
      errors.push('format 必须为 markdown 或 json')
    } else {
      format = rawFormat
    }
  }

  if (errors.length > 0) return { ok: false, error: errorText(errors) }
  return { ok: true, tolerance, format }
}

// ---------------------------------------------------------------------------
// Checks
// ---------------------------------------------------------------------------

function allowedError(tolerance, expected, actual) {
  return tolerance + FLOAT_REL_EPSILON * Math.max(1, Math.abs(expected), Math.abs(actual))
}

/** Number of checks a model produces (used when rendering without evaluation). */
function countChecks(model) {
  const periods = model.periods.length
  return periods * 11 + Math.max(0, periods - 1) + (hasRollforward(model) ? 3 : 0)
}

/**
 * Run every deterministic check on a validated model returned by
 * {@link validateStatements}.
 *
 * @returns {{findings: object[], summary: {errors: number, warnings: number}, clean: boolean, totalChecks: number}}
 */
export function evaluateChecks(model, options = {}) {
  const tolerance = isFiniteNumber(options.tolerance) && options.tolerance >= 0
    ? cleanZero(options.tolerance)
    : DEFAULT_TOLERANCE
  const findings = []
  let totalChecks = 0

  function recordEquation({ code, period, expected, actual, describe }) {
    totalChecks += 1
    const difference = actual - expected
    if (Math.abs(difference) > allowedError(tolerance, expected, actual)) {
      findings.push({
        code,
        severity: 'error',
        message: `${describe}：期望 ${formatAmount(expected)}，实际 ${formatAmount(actual)}，差异 ${formatSigned(difference)}（容差 ${formatAmount(tolerance)}）。`,
        expected: cleanZero(expected),
        actual: cleanZero(actual),
        difference: cleanZero(difference),
        period,
      })
    }
  }

  function recordCashAtMostCurrent({ period, current, cash }) {
    totalChecks += 1
    const difference = cash - current
    if (difference > allowedError(tolerance, current, cash)) {
      findings.push({
        code: 'BS_CASH_EXCEEDS_CURRENT',
        severity: 'warning',
        message: `货币资金不应超过流动资产合计（balanceSheet.assets.cash ≤ balanceSheet.assets.current；current 为包含 cash 的流动资产合计）：上限 ${formatAmount(current)}，实际 ${formatAmount(cash)}，超出 ${formatAmount(difference)}（容差 ${formatAmount(tolerance)}）。`,
        expected: cleanZero(current),
        actual: cleanZero(cash),
        difference: cleanZero(difference),
        period,
      })
    }
  }

  for (let index = 0; index < model.periods.length; index += 1) {
    const period = model.periods[index]
    const label = period.label
    const { assets, liabilities, equity } = period.balanceSheet
    const income = period.incomeStatement
    const cash = period.cashFlow

    // Balance sheet
    recordEquation({
      code: 'BS_ASSETS_TOTAL',
      period: label,
      expected: assets.current + assets.nonCurrent,
      actual: assets.total,
      describe: '资产总计应等于流动资产与非流动资产之和（balanceSheet.assets.total = assets.current + assets.nonCurrent）',
    })
    recordCashAtMostCurrent({ period: label, current: assets.current, cash: assets.cash })
    recordEquation({
      code: 'BS_LIABILITIES_TOTAL',
      period: label,
      expected: liabilities.current + liabilities.nonCurrent,
      actual: liabilities.total,
      describe: '负债合计应等于流动负债与非流动负债之和（balanceSheet.liabilities.total = liabilities.current + liabilities.nonCurrent）',
    })
    recordEquation({
      code: 'BS_EQUITY_TOTAL',
      period: label,
      expected: equity.shareCapital + equity.retainedEarnings + equity.other,
      actual: equity.total,
      describe: '所有者权益合计应等于股本、留存收益与其他权益之和（balanceSheet.equity.total = equity.shareCapital + equity.retainedEarnings + equity.other）',
    })
    recordEquation({
      code: 'BS_BALANCE',
      period: label,
      expected: liabilities.total + equity.total,
      actual: assets.total,
      describe: '资产负债表不平：资产总计应等于负债合计与所有者权益合计之和（balanceSheet.assets.total = liabilities.total + equity.total）',
    })

    // Income statement
    recordEquation({
      code: 'IS_OPERATING_PROFIT',
      period: label,
      expected: income.revenue - income.cost - income.operatingExpenses,
      actual: income.operatingProfit,
      describe: '营业利润应等于营业收入减营业成本与营业费用（incomeStatement.operatingProfit = revenue - cost - operatingExpenses）',
    })
    recordEquation({
      code: 'IS_PROFIT_BEFORE_TAX',
      period: label,
      expected: income.operatingProfit + income.nonOperatingNet,
      actual: income.profitBeforeTax,
      describe: '利润总额应等于营业利润加营业外收支净额（incomeStatement.profitBeforeTax = operatingProfit + nonOperatingNet）',
    })
    recordEquation({
      code: 'IS_NET_PROFIT',
      period: label,
      expected: income.profitBeforeTax - income.incomeTax,
      actual: income.netProfit,
      describe: '净利润应等于利润总额减所得税费用（incomeStatement.netProfit = profitBeforeTax - incomeTax）',
    })

    // Cash flow statement
    recordEquation({
      code: 'CF_NET_INCREASE',
      period: label,
      expected: cash.operating + cash.investing + cash.financing,
      actual: cash.netIncrease,
      describe: '现金净增加额应等于经营活动、投资活动与筹资活动现金流量净额之和（cashFlow.netIncrease = operating + investing + financing）',
    })
    recordEquation({
      code: 'CF_ENDING_CASH',
      period: label,
      expected: cash.beginningCash + cash.netIncrease,
      actual: cash.endingCash,
      describe: '期末现金余额应等于期初现金余额加净增加额（cashFlow.endingCash = beginningCash + netIncrease）',
    })
    recordEquation({
      code: 'CF_CASH_TIE',
      period: label,
      expected: assets.cash,
      actual: cash.endingCash,
      describe: '现金流量表期末现金应等于资产负债表货币资金（cashFlow.endingCash = balanceSheet.assets.cash）',
    })

    // Multi-period cash continuity: previous ending cash = current beginning cash.
    if (index > 0) {
      const previous = model.periods[index - 1]
      recordEquation({
        code: 'CF_LINK',
        period: label,
        expected: previous.cashFlow.endingCash,
        actual: cash.beginningCash,
        describe: `相邻期间现金余额应衔接（上一期 ${previous.label} 的 cashFlow.endingCash = 本期 ${label} 的 cashFlow.beginningCash）`,
      })
    }
  }

  // Equity rollforward is treated as covering the last period in the list.
  if (hasRollforward(model)) {
    const roll = model.equityRollforward
    const last = model.periods[model.periods.length - 1]
    const lastLabel = last.label
    recordEquation({
      code: 'EQ_ROLLFORWARD',
      period: lastLabel,
      expected: roll.beginningRetainedEarnings + roll.netProfit - roll.dividends - roll.otherAppropriations,
      actual: roll.endingRetainedEarnings,
      describe: '留存收益滚动应成立（equityRollforward.endingRetainedEarnings = beginningRetainedEarnings + netProfit - dividends - otherAppropriations）',
    })
    recordEquation({
      code: 'EQ_ROLLFORWARD_NET_PROFIT',
      period: lastLabel,
      expected: last.incomeStatement.netProfit,
      actual: roll.netProfit,
      describe: `留存收益滚动表净利润应等于最后一期（${lastLabel}）利润表净利润（equityRollforward.netProfit = incomeStatement.netProfit）`,
    })
    recordEquation({
      code: 'EQ_ROLLFORWARD_RETAINED_EARNINGS',
      period: lastLabel,
      expected: last.balanceSheet.equity.retainedEarnings,
      actual: roll.endingRetainedEarnings,
      describe: `留存收益滚动表期末留存收益应等于最后一期（${lastLabel}）资产负债表留存收益（equityRollforward.endingRetainedEarnings = balanceSheet.equity.retainedEarnings）`,
    })
  }

  const errors = findings.reduce((count, finding) => count + (finding.severity === 'error' ? 1 : 0), 0)
  const warnings = findings.length - errors
  return {
    findings,
    summary: { errors, warnings },
    clean: findings.length === 0,
    totalChecks,
  }
}

// ---------------------------------------------------------------------------
// Workpaper (Markdown)
// ---------------------------------------------------------------------------

const STATEMENT_GROUPS = Object.freeze([
  {
    name: '资产负债表',
    prefix: 'balanceSheet',
    rows: Object.freeze([
      ['assets.cash', '货币资金', (period) => period.balanceSheet.assets.cash],
      ['assets.current', '流动资产合计', (period) => period.balanceSheet.assets.current],
      ['assets.nonCurrent', '非流动资产合计', (period) => period.balanceSheet.assets.nonCurrent],
      ['assets.total', '资产总计', (period) => period.balanceSheet.assets.total],
      ['liabilities.current', '流动负债合计', (period) => period.balanceSheet.liabilities.current],
      ['liabilities.nonCurrent', '非流动负债合计', (period) => period.balanceSheet.liabilities.nonCurrent],
      ['liabilities.total', '负债合计', (period) => period.balanceSheet.liabilities.total],
      ['equity.shareCapital', '股本（实收资本）', (period) => period.balanceSheet.equity.shareCapital],
      ['equity.retainedEarnings', '留存收益', (period) => period.balanceSheet.equity.retainedEarnings],
      ['equity.other', '其他权益', (period) => period.balanceSheet.equity.other],
      ['equity.total', '所有者权益合计', (period) => period.balanceSheet.equity.total],
    ]),
  },
  {
    name: '利润表',
    prefix: 'incomeStatement',
    rows: Object.freeze([
      ['revenue', '营业收入', (period) => period.incomeStatement.revenue],
      ['cost', '营业成本', (period) => period.incomeStatement.cost],
      ['operatingExpenses', '营业费用', (period) => period.incomeStatement.operatingExpenses],
      ['operatingProfit', '营业利润', (period) => period.incomeStatement.operatingProfit],
      ['nonOperatingNet', '营业外收支净额', (period) => period.incomeStatement.nonOperatingNet],
      ['profitBeforeTax', '利润总额', (period) => period.incomeStatement.profitBeforeTax],
      ['incomeTax', '所得税费用', (period) => period.incomeStatement.incomeTax],
      ['netProfit', '净利润', (period) => period.incomeStatement.netProfit],
    ]),
  },
  {
    name: '现金流量表',
    prefix: 'cashFlow',
    rows: Object.freeze([
      ['operating', '经营活动现金流量净额', (period) => period.cashFlow.operating],
      ['investing', '投资活动现金流量净额', (period) => period.cashFlow.investing],
      ['financing', '筹资活动现金流量净额', (period) => period.cashFlow.financing],
      ['netIncrease', '现金净增加额', (period) => period.cashFlow.netIncrease],
      ['beginningCash', '期初现金余额', (period) => period.cashFlow.beginningCash],
      ['endingCash', '期末现金余额', (period) => period.cashFlow.endingCash],
    ]),
  },
])

const ROLLFORWARD_ROWS = Object.freeze([
  ['beginningRetainedEarnings', '期初留存收益'],
  ['netProfit', '净利润'],
  ['dividends', '股利分配'],
  ['otherAppropriations', '其他计提/调整'],
  ['endingRetainedEarnings', '期末留存收益'],
])

/**
 * Render the human-readable workpaper Markdown: one table per period, an
 * optional retained-earnings rollforward table, the failed-item list, and the
 * "arithmetic only" disclaimer. Pure and deterministic.
 */
export function renderWorkpaper(model, evaluation, options = {}) {
  const tolerance = isFiniteNumber(options.tolerance) && options.tolerance >= 0
    ? cleanZero(options.tolerance)
    : DEFAULT_TOLERANCE
  const totalChecks = Number.isInteger(options.totalChecks) ? options.totalChecks : countChecks(model)
  const findings = evaluation.findings
  const summary = evaluation.summary
  const clean = evaluation.clean
  const entity = model.entity === '' ? '（未提供）' : oneLine(model.entity)
  const currency = model.currency === '' ? '（未提供）' : oneLine(model.currency)
  const labels = model.periods.map((period) => oneLine(period.label)).join('、')

  const lines = []
  lines.push(`# ${WORKPAPER_TITLE}`, '')
  lines.push(`- 主体：${entity}`)
  lines.push(`- 币种：${currency}`)
  lines.push(`- 期间：${labels}（共 ${model.periods.length} 期）`)
  lines.push(`- 容差：${formatAmount(tolerance)}`)
  if (clean) {
    lines.push(`- 结论：**clean**（errors 0，warnings 0；共执行 ${totalChecks} 项检查，全部通过）`)
  } else {
    lines.push(`- 结论：**不干净**（errors ${summary.errors}，warnings ${summary.warnings}；共执行 ${totalChecks} 项检查）`)
  }
  lines.push('')
  lines.push(`> 声明：本工作底稿${DISCLAIMER}。`)
  lines.push('')
  lines.push('## 各期报表数据', '')

  for (const period of model.periods) {
    lines.push(`### 期间 ${oneLine(period.label)}`, '')
    lines.push('| 报表 | 项目 | 字段 | 金额 |')
    lines.push('| --- | --- | --- | ---: |')
    for (const group of STATEMENT_GROUPS) {
      for (const [field, item, read] of group.rows) {
        lines.push(`| ${group.name} | ${item} | ${group.prefix}.${field} | ${formatAmount(read(period))} |`)
      }
    }
    lines.push('')
  }

  if (hasRollforward(model)) {
    const rollforward = model.equityRollforward
    const lastLabel = oneLine(model.periods[model.periods.length - 1].label)
    lines.push(`## 留存收益滚动表（equityRollforward → 最后一期 ${lastLabel}）`, '')
    lines.push('| 项目 | 字段 | 金额 |')
    lines.push('| --- | --- | ---: |')
    for (const [field, item] of ROLLFORWARD_ROWS) {
      lines.push(`| ${item} | equityRollforward.${field} | ${formatAmount(rollforward[field])} |`)
    }
    lines.push('')
    lines.push('> 注：dividends 与 otherAppropriations 在滚动等式中作为减项；负值表示冲回或增加。')
    lines.push('')
  }

  lines.push('## 失败项', '')
  if (findings.length === 0) {
    lines.push(`未发现勾稽差异（共执行 ${totalChecks} 项检查，0 error、0 warning）。`, '')
  } else {
    lines.push(`共 ${findings.length} 项（error ${summary.errors}，warning ${summary.warnings}）。`, '')
    for (const finding of findings) {
      lines.push(`- **[${finding.severity}] \`${finding.code}\`**（期间 ${oneLine(finding.period)}）：${oneLine(finding.message)}`)
    }
    lines.push('')
    lines.push('> 说明：差异 = 实际 - 期望；等式检查仅在 |差异| 不超过容差（另含浮点舍入容许量）时通过；`BS_CASH_EXCEEDS_CURRENT` 为提示项，差异大于容差即触发。', '')
  }

  lines.push('## 声明与局限', '')
  lines.push(`- 本工作底稿${DISCLAIMER}；不执行审计、审阅或税务鉴证程序。`)
  lines.push('- 数据完全来自调用方输入；未执行函证、监盘、凭证抽查等程序，未验证输入的真实性与完整性。')
  lines.push('- 不做货币换算；不同币种的数据不可直接相加或比较。')
  lines.push('- 不做会计准则（如 IFRS / 中国企业会计准则）解释、科目重分类、合并抵销或披露完整性判断。')
  lines.push('- 未检查项：期初留存收益与上一期期末留存收益的衔接、现金流量表补充资料（MVP 范围外）。')
  lines.push('')
  return lines.join('\n')
}

// ---------------------------------------------------------------------------
// Public entry point
// ---------------------------------------------------------------------------

/**
 * Validate `statements`, run all checks, and return the result object consumed
 * by the tool (and by embedders). Never throws: invalid input or an unexpected
 * internal failure returns `{ ok: false, error }`.
 *
 * @param {object} statements input `statements` object
 * @param {{tolerance?: number, format?: 'markdown' | 'json'}} [options]
 */
export function checkStatements(statements, options = {}) {
  try {
    const normalized = normalizeOptions(options)
    if (!normalized.ok) return { ok: false, error: normalized.error }

    const validation = validateStatements(statements)
    if (!validation.ok) return { ok: false, error: validation.error }

    const { model } = validation
    const evaluation = evaluateChecks(model, { tolerance: normalized.tolerance })
    const result = {
      ok: true,
      entity: model.entity,
      currency: model.currency,
      periodCount: model.periods.length,
      findings: evaluation.findings,
      summary: evaluation.summary,
      clean: evaluation.clean,
    }
    if (normalized.format === 'markdown') {
      result.markdown = renderWorkpaper(model, evaluation, {
        tolerance: normalized.tolerance,
        totalChecks: evaluation.totalChecks,
      })
    }
    return result
  } catch (error) {
    return { ok: false, error: `内部错误：${String(error?.message ?? error)}` }
  }
}
