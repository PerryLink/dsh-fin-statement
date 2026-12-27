/**
 * dsh-fin-statement — deterministic three-statement tie-out and workpaper for
 * DeepSeek Harness.
 *
 * Host-only Cordis plugin: registers the model-visible `fin_statement_check`
 * tool. All validation, arithmetic checks and workpaper rendering live in
 * lib/statement.mjs; the tool is a thin adapter that turns malformed input into
 * `{ ok: false, error }` instead of throwing into the host.
 */
import { checkStatements } from './lib/statement.mjs'

export const name = 'dsh-fin-statement'
export const inject = ['tools']
export const TOOL_NAME = 'fin_statement_check'
export const TOOL_NAMES = Object.freeze([TOOL_NAME])

// ---------------------------------------------------------------------------
// Output schema
//
// DSH accepts a documented JSON Schema subset for tool output and parameter
// schemas: one scalar `type` per node, object properties/required/
// additionalProperties, array items, scalar enum/const and exact-one oneOf.
// The schema mirrors `{ ok, entity, currency, periodCount, findings,
// summary: { errors, warnings }, clean, markdown? }`; `{ ok: false, error }`
// is the only shape used when input validation fails.
// ---------------------------------------------------------------------------

const FINDING_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['code', 'severity', 'message', 'expected', 'actual', 'difference', 'period'],
  properties: {
    code: { type: 'string', description: '检查项代码，例如 BS_BALANCE。' },
    severity: { type: 'string', enum: ['error', 'warning'], description: 'equation 类失败为 error；货币资金超过流动资产合计为 warning。' },
    message: { type: 'string', description: '含期望、实际、差异与容差的中文说明。' },
    expected: { type: 'number', description: '期望值（等式右侧/应有值；warning 为上限）。' },
    actual: { type: 'number', description: '输入报表中的实际值（等式左侧/被检查值）。' },
    difference: { type: 'number', description: 'actual - expected。' },
    period: { type: 'string', description: '发现所属期间标签；CF_LINK 归到本期，留存收益滚动归到最后一期。' },
  },
}

const SUMMARY_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['errors', 'warnings'],
  properties: {
    errors: { type: 'integer', description: 'severity = error 的 findings 数量。' },
    warnings: { type: 'integer', description: 'severity = warning 的 findings 数量。' },
  },
}

const OUTPUT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['ok'],
  properties: {
    ok: { type: 'boolean', description: 'true = 输入有效且检查已执行；false = 输入/参数无效或内部错误（见 error）。' },
    error: { type: 'string', description: 'ok=false 时的中文错误说明。' },
    entity: { type: 'string', description: '主体名称；未提供时为空字符串。' },
    currency: { type: 'string', description: '币种标识；未提供时为空字符串。' },
    periodCount: { type: 'integer', description: '期间数量。' },
    findings: { type: 'array', items: FINDING_SCHEMA, description: '未通过的检查项（按检查顺序；无则为空数组）。' },
    summary: SUMMARY_SCHEMA,
    clean: { type: 'boolean', description: 'true = 没有任何 error/warning；仅在 ok=true 时有意义。' },
    markdown: { type: 'string', description: 'format=markdown（默认）时的工作底稿 Markdown；format=json 时省略。' },
  },
}

// ---------------------------------------------------------------------------
// Input schema (parameters.statements)
//
// `periods`, per-period statements and `equityRollforward` are fully described
// so the model can build the payload from the tool definition alone.
// `additionalProperties: true` reflects the documented policy: unknown fields
// are allowed and ignored (also at the top-level tool arguments, where the
// runtime ignores them).
// ---------------------------------------------------------------------------

const NUMBER = (description) => ({ type: 'number', description })

const BALANCE_SHEET_SCHEMA = {
  type: 'object',
  additionalProperties: true,
  required: ['assets', 'liabilities', 'equity'],
  description: '资产负债表。assets.current 是包含 cash 的流动资产合计；equity.other 是除股本与留存收益外的其他权益。',
  properties: {
    assets: {
      type: 'object',
      additionalProperties: true,
      required: ['cash', 'current', 'nonCurrent', 'total'],
      properties: {
        cash: NUMBER('货币资金（应包含在 current 内）。'),
        current: NUMBER('流动资产合计（包含 cash）。'),
        nonCurrent: NUMBER('非流动资产合计。'),
        total: NUMBER('资产总计（= current + nonCurrent）。'),
      },
    },
    liabilities: {
      type: 'object',
      additionalProperties: true,
      required: ['current', 'nonCurrent', 'total'],
      properties: {
        current: NUMBER('流动负债合计。'),
        nonCurrent: NUMBER('非流动负债合计。'),
        total: NUMBER('负债合计（= current + nonCurrent）。'),
      },
    },
    equity: {
      type: 'object',
      additionalProperties: true,
      required: ['shareCapital', 'retainedEarnings', 'other', 'total'],
      properties: {
        shareCapital: NUMBER('股本/实收资本。'),
        retainedEarnings: NUMBER('留存收益。'),
        other: NUMBER('其他权益。'),
        total: NUMBER('所有者权益合计（= shareCapital + retainedEarnings + other）。'),
      },
    },
  },
}

const INCOME_STATEMENT_SCHEMA = {
  type: 'object',
  additionalProperties: true,
  required: [
    'revenue',
    'cost',
    'operatingExpenses',
    'operatingProfit',
    'nonOperatingNet',
    'profitBeforeTax',
    'incomeTax',
    'netProfit',
  ],
  description: '利润表。operatingProfit = revenue - cost - operatingExpenses；profitBeforeTax = operatingProfit + nonOperatingNet；netProfit = profitBeforeTax - incomeTax。',
  properties: {
    revenue: NUMBER('营业收入。'),
    cost: NUMBER('营业成本。'),
    operatingExpenses: NUMBER('营业费用（期间费用等）。'),
    operatingProfit: NUMBER('营业利润。'),
    nonOperatingNet: NUMBER('营业外收支净额。'),
    profitBeforeTax: NUMBER('利润总额。'),
    incomeTax: NUMBER('所得税费用。'),
    netProfit: NUMBER('净利润。'),
  },
}

const CASH_FLOW_SCHEMA = {
  type: 'object',
  additionalProperties: true,
  required: ['operating', 'investing', 'financing', 'netIncrease', 'beginningCash', 'endingCash'],
  description: '现金流量表主表。netIncrease = operating + investing + financing；endingCash = beginningCash + netIncrease，且 endingCash 应等于 balanceSheet.assets.cash。现金流附注（补充资料）不建模、可选，传入未知字段会被忽略。',
  properties: {
    operating: NUMBER('经营活动产生的现金流量净额。'),
    investing: NUMBER('投资活动产生的现金流量净额。'),
    financing: NUMBER('筹资活动产生的现金流量净额。'),
    netIncrease: NUMBER('现金及现金等价物净增加额。'),
    beginningCash: NUMBER('期初现金及现金等价物余额。'),
    endingCash: NUMBER('期末现金及现金等价物余额。'),
  },
}

const PERIOD_SCHEMA = {
  type: 'object',
  additionalProperties: true,
  required: ['label', 'balanceSheet', 'incomeStatement', 'cashFlow'],
  properties: {
    label: { type: 'string', description: '期间标签，例如 "2025" 或 "2025-12-31"；用于 findings.period 与工作底稿标题。' },
    balanceSheet: BALANCE_SHEET_SCHEMA,
    incomeStatement: INCOME_STATEMENT_SCHEMA,
    cashFlow: CASH_FLOW_SCHEMA,
  },
}

const ROLLFORWARD_SCHEMA = {
  type: 'object',
  additionalProperties: true,
  required: [
    'beginningRetainedEarnings',
    'netProfit',
    'dividends',
    'otherAppropriations',
    'endingRetainedEarnings',
  ],
  description: '可选：留存收益滚动表，视为覆盖最后一期（期间列表最后一期）。endingRetainedEarnings = beginningRetainedEarnings + netProfit - dividends - otherAppropriations；netProfit 应与最后一期 incomeStatement.netProfit 一致；endingRetainedEarnings 应与最后一期 balanceSheet.equity.retainedEarnings 一致。',
  properties: {
    beginningRetainedEarnings: NUMBER('期初留存收益。'),
    netProfit: NUMBER('本期净利润（与最后一期利润表净利润核对）。'),
    dividends: NUMBER('股利分配（滚动等式中作为减项）。'),
    otherAppropriations: NUMBER('其他计提/调整（滚动等式中作为减项）。'),
    endingRetainedEarnings: NUMBER('期末留存收益（与最后一期资产负债表留存收益核对）。'),
  },
}

const STATEMENTS_SCHEMA = {
  type: 'object',
  additionalProperties: true,
  required: ['periods'],
  description: '三表勾稽输入。periods 至少 1 期、按时间从早到晚排列；每期必须提供 balanceSheet、incomeStatement、cashFlow 的全部字段（有限数值，可为负数，绝对值 ≤ 1e300）。entity、currency、equityRollforward 可选；未知字段允许并忽略。',
  properties: {
    entity: { type: 'string', description: '可选：主体名称。' },
    currency: { type: 'string', description: '可选：币种标识（例如 CNY）；本工具不做换算。' },
    periods: {
      type: 'array',
      description: '报表期间列表（至少 1 期，按时间从早到晚；相邻期检查上一期 cashFlow.endingCash = 本期 cashFlow.beginningCash）。',
      items: PERIOD_SCHEMA,
    },
    equityRollforward: ROLLFORWARD_SCHEMA,
  },
}

const TOOL_PARAMETERS_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['statements'],
  properties: {
    statements: STATEMENTS_SCHEMA,
    tolerance: {
      type: 'number',
      description: '勾稽容差（非负有限数值，默认 1）：|实际 - 期望| ≤ 容差即视为一致；0 表示仅容忍浮点舍入误差。',
    },
    format: {
      type: 'string',
      enum: ['markdown', 'json'],
      description: '输出格式：markdown（默认，返回工作底稿 markdown 字段）或 json（省略 markdown 字段，render 直接返回 JSON）。',
    },
  },
}

// ---------------------------------------------------------------------------
// Tool
// ---------------------------------------------------------------------------

const TOOL_DESCRIPTION = [
  '对三张财务报表（资产负债表、利润表、现金流量表）做确定性算术勾稽，并生成可读工作底稿（dsh-fin-statement）。',
  '',
  '检查表内合计、利润表逐级计算、现金流量净额与期末现金、期末现金与资产负债表货币资金、相邻期现金衔接，以及可选留存收益滚动表（equityRollforward 视为覆盖最后一期）。',
  '不一致项写入 findings：equation 类失败为 error，货币资金超过流动资产合计为 warning。ok=true 仅表示输入有效且检查已执行；clean=true 才表示没有任何 error/warning。输入不合法时返回 {ok:false,error}，不抛异常。',
  '仅做算术勾稽：不做货币换算、不做会计准则（如 IFRS）解释、不出具审计意见或税务结论。statements 内的未知字段允许并忽略。',
].join('\n')

function inputObject(args) {
  return args !== null && typeof args === 'object' && !Array.isArray(args) ? args : {}
}

function makeCheckTool(fiberSignal) {
  return {
    name: TOOL_NAME,
    description: TOOL_DESCRIPTION,
    parameters: TOOL_PARAMETERS_SCHEMA,
    output: {
      schema: OUTPUT_SCHEMA,
      render(_args, value) {
        if (value.ok !== true) {
          return [{ type: 'text', text: `fin_statement_check 失败：${typeof value.error === 'string' ? value.error : '未知错误'}` }]
        }
        if (typeof value.markdown === 'string') return [{ type: 'text', text: value.markdown }]
        return [{ type: 'text', text: JSON.stringify(value, null, 2) }]
      },
    },
    isConcurrencySafe: () => true,
    async execute(args, exec) {
      try {
        const signal = exec?.signal && fiberSignal ? AbortSignal.any([exec.signal, fiberSignal]) : (exec?.signal ?? fiberSignal)
        signal?.throwIfAborted()
        const input = inputObject(args)
        return checkStatements(input.statements, {
          tolerance: input.tolerance,
          format: input.format,
        })
      } catch (error) {
        return { ok: false, error: `内部错误：${String(error?.message ?? error)}` }
      }
    },
  }
}

// ---------------------------------------------------------------------------
// Cordis plugin entry
// ---------------------------------------------------------------------------

/**
 * Apply the dsh-fin-statement bundle row.
 * @param {object} ctx Cordis host plugin context (requires `tools`)
 */
export function apply(ctx) {
  const fiberSignal = ctx?.fiber?.signal
  if (fiberSignal?.aborted) return
  const tools = [makeCheckTool(fiberSignal)]
  ctx.effect(() => {
    const disposers = tools.map((tool) => ctx.tools.register(tool))
    return () => {
      for (const dispose of disposers) {
        if (typeof dispose === 'function') dispose()
      }
    }
  }, 'dsh-fin-statement: fin_statement_check tool')
}

// Library entry points are re-exported for embedders that import the package
// root; the same functions are available from `dsh-fin-statement/lib/statement.mjs`.
export {
  CHECK_CODES,
  DEFAULT_TOLERANCE,
  DISCLAIMER,
  checkStatements,
  evaluateChecks,
  formatAmount,
  normalizeOptions,
  renderWorkpaper,
  validateStatements,
} from './lib/statement.mjs'
