# dsh-fin-statement

DeepSeek Harness 的**确定性三表勾稽与工作底稿**插件（**0.2.3**，host-only、纯 JS、无构建、无第三方依赖）。

> **声明 / Disclaimer**：本项目是 PerryLink 社区插件，**与 DeepSeek 官方无关联（not affiliated with DeepSeek）**。DeepSeek、DeepSeek Harness 等名称归其各自权利人所有。许可证：Apache-2.0。

`dsh-fin-statement` 对资产负债表、利润表与现金流量表做**纯算术勾稽**，生成可读的 Markdown 工作底稿，并可由独立 CLI / 库 API 生成绑定输入与底稿字节的 **SHA-256 证据清单**。它**不写财报、不做 AI 生成、不做审计意见、不做税务结论、不做货币换算、不做会计准则（如 IFRS / 中国企业会计准则）解释**。检查完全确定：相同输入永远得到相同的 findings、计数与工作底稿；不做模型调用、不联网。工具调用自身不落盘；独立 CLI 仅在显式 `--out` / `--evidence-out` 时写到指定文件。

```text
输入 statements ──▶ 校验/归一化 ──▶ 确定性检查 ──▶ { ok, entity, currency, periodCount,
                                                    findings, summary, clean, markdown? }
```

最近一次核验：DeepSeek Harness `dsh-v0.3.0-rc.4`（2026-12-18）。

> **npm 发布状态（2026-12-19）**：已发布 [`dsh-fin-statement@0.2.3`](https://www.npmjs.com/package/dsh-fin-statement)（首次发布，手工 token，**无 npm provenance / OIDC 证明**）；GitHub tag/Release 为 `v0.2.3`。英文说明见 [README-en.md](README-en.md)。

### 运行时开销与权限速览

| 维度 | 声明与边界 |
|---|---|
| **挂载组件** | 1 个宿主工具（`fin_statement_check`）与独立离线 CLI（`dsh-fin-statement`）；纯 JS host-only，无 UI、零第三方依赖 |
| **权限与隔离** | 工具调用本身零落盘；仅独立 CLI 在显式指定 `--out` / `--evidence-out` 时输出工作底稿与 SHA-256 证据清单 |
| **外联与网络** | 零外联、零遥测；全部 15 类三表算术勾稽检查在本地确定性完成 |
| **模型与上下文开销** | 0 模型调用；仅作纯算术勾稽，不生成财报、不作审计意见或会计准则解释 |

## 工具

插件注册一个模型可见工具：`fin_statement_check`。

| 参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `statements` | object | 是 | 三表数据，见下「输入 schema」。缺失、类型错误或字段不合法时返回 `{ok:false, error}`。 |
| `tolerance` | number | 否 | 勾稽容差，非负有限数，默认 `1`。`\|实际 - 期望\| ≤ 容差` 视为一致；`0` 表示仅容忍二进制浮点舍入误差。 |
| `format` | `markdown` \| `json` | 否 | 默认 `markdown`：结果含 `markdown` 字段（工作底稿），`render` 输出该 Markdown。`json`：省略 `markdown`，`render` 输出格式化 JSON。 |

### 输出

```json
{
  "ok": true,
  "entity": "示例制造有限公司",
  "currency": "CNY",
  "periodCount": 2,
  "findings": [
    {
      "code": "BS_BALANCE",
      "severity": "error",
      "message": "资产负债表不平：……：期望 1,060，实际 1,110，差异 +50（容差 1）。",
      "expected": 1060,
      "actual": 1110,
      "difference": 50,
      "period": "2025"
    }
  ],
  "summary": { "errors": 1, "warnings": 0 },
  "clean": false,
  "markdown": "# 三表勾稽工作底稿\n..."
}
```

- `ok`：`true` 仅表示**输入有效且检查已执行**；输入/参数无效或内部错误时为 `false` 并带 `error`（不携带 `findings/summary/clean/markdown`）。**输入不合法不会抛到宿主**。
- `clean`：`true` = 没有任何 `error` 或 `warning`（`summary.errors === 0 && summary.warnings === 0`）。**只有 `clean` 才是勾稽通过**；有 findings 时 `ok` 仍为 `true`、`clean` 为 `false`。
- `entity` / `currency`：未提供时为 `""`（工作底稿显示「（未提供）」）。
- `findings`：按检查顺序排列；`difference = actual - expected`。`equation` 类失败为 `error`；`BS_CASH_EXCEEDS_CURRENT` 为 `warning`（提示现金应包含在流动资产合计中），其 `expected` 为上限 `assets.current`、`actual` 为 `assets.cash`、`difference` 为超出额。
- `markdown`：仅 `format=markdown`（默认）时存在。
- 未知字段策略：`statements`（含 `periods[]`、各报表对象、`equityRollforward`）内的未知字段**允许并忽略**，不产生 finding、不回显；工具顶层未知参数同样忽略。请对照 schema 检查字段名拼写。

## 输入 schema

```json
{
  "entity": "可选公司名",
  "currency": "可选，如 CNY",
  "periods": [
    {
      "label": "2025",
      "balanceSheet": {
        "assets": { "cash": 0, "current": 0, "nonCurrent": 0, "total": 0 },
        "liabilities": { "current": 0, "nonCurrent": 0, "total": 0 },
        "equity": { "shareCapital": 0, "retainedEarnings": 0, "other": 0, "total": 0 }
      },
      "incomeStatement": {
        "revenue": 0, "cost": 0, "operatingExpenses": 0, "operatingProfit": 0,
        "nonOperatingNet": 0, "profitBeforeTax": 0, "incomeTax": 0, "netProfit": 0
      },
      "cashFlow": {
        "operating": 0, "investing": 0, "financing": 0,
        "netIncrease": 0, "beginningCash": 0, "endingCash": 0
      }
    }
  ],
  "equityRollforward": {
    "beginningRetainedEarnings": 0, "netProfit": 0,
    "dividends": 0, "otherAppropriations": 0, "endingRetainedEarnings": 0
  }
}
```

字段约定：

- `periods`：**至少 1 期**，按时间从早到晚排列；相邻期按 `previous.cashFlow.endingCash = current.cashFlow.beginningCash` 检查衔接。每期的 `balanceSheet`、`incomeStatement`、`cashFlow` 三张表及其全部字段均必填。
- `balanceSheet.assets.current` 是**包含** `assets.cash` 的流动资产合计；`cash` 必须在 `balanceSheet.assets` 中。
- 所有数值字段必须为**有限数**，**可为负数**（亏损、负现金流、负权益等均允许）；绝对值须 ≤ `1e300`（避免求和/求差溢出成 `Infinity`）。`null`、字符串、布尔、`NaN`/`Infinity`、对象/数组均会被拒绝。
- `label`：非空字符串，用于 `findings.period` 与工作底稿标题；`entity` / `currency` / `label` 会去除首尾空白。`entity`、`currency`、`equityRollforward` 省略或为 `null` 视为未提供。
- `equityRollforward`（可选）：**视为覆盖最后一期**（`periods` 的最后一期；只有一期时即该期）。其 `netProfit` 与最后一期 `incomeStatement.netProfit` 核对，`endingRetainedEarnings` 与最后一期 `equity.retainedEarnings` 核对，findings 的 `period` 记为最后一期 `label`。多期报表的 `beginningRetainedEarnings` 与上一期期末留存收益的衔接**不在 MVP 检查范围内**（见「局限」）。
- 现金流附注（补充资料，如折旧、非现金投资/筹资）**不在输入 schema 中，为可选项**：不检查；若传入 `cashFlowNotes` 等字段会被归入未知字段忽略。
- 未知字段允许并忽略；缺字段、非数字、`periods` 为空或类型错误返回 `{ok:false, error}`，错误信息带 JSON 路径（最多展示 12 条，其余汇总为「另有 N 项错误」）。

## 检查清单

共 15 个 finding code、默认 `1` 期无滚动表时执行 11 项检查（每多一期 +11 项、多一对相邻期 +1 项 `CF_LINK`、含 `equityRollforward` 时 +3 项）。

| 代码 | 级别 | 期间 | 等式 / 条件 | 期望 vs 实际 |
|---|---|---|---|---|
| `BS_ASSETS_TOTAL` | error | 本期 | `assets.total = assets.current + assets.nonCurrent` | 期望 = `current + nonCurrent`，实际 = `total` |
| `BS_CASH_EXCEEDS_CURRENT` | warning | 本期 | `assets.cash ≤ assets.current`（`current` 应包含 `cash`） | 期望（上限）= `current`，实际 = `cash`；`difference > 容差` 即触发 |
| `BS_LIABILITIES_TOTAL` | error | 本期 | `liabilities.total = liabilities.current + liabilities.nonCurrent` | 期望 = `current + nonCurrent`，实际 = `total` |
| `BS_EQUITY_TOTAL` | error | 本期 | `equity.total = equity.shareCapital + equity.retainedEarnings + equity.other` | 期望 = 三项之和，实际 = `total` |
| `BS_BALANCE` | error | 本期 | `assets.total = liabilities.total + equity.total` | 期望 = 负债合计 + 权益合计，实际 = `assets.total` |
| `IS_OPERATING_PROFIT` | error | 本期 | `operatingProfit = revenue - cost - operatingExpenses` | 期望 = 计算值，实际 = `operatingProfit` |
| `IS_PROFIT_BEFORE_TAX` | error | 本期 | `profitBeforeTax = operatingProfit + nonOperatingNet` | 期望 = 计算值，实际 = `profitBeforeTax` |
| `IS_NET_PROFIT` | error | 本期 | `netProfit = profitBeforeTax - incomeTax` | 期望 = 计算值，实际 = `netProfit` |
| `CF_NET_INCREASE` | error | 本期 | `netIncrease = operating + investing + financing` | 期望 = 三项之和，实际 = `netIncrease` |
| `CF_ENDING_CASH` | error | 本期 | `endingCash = beginningCash + netIncrease` | 期望 = 计算值，实际 = `endingCash` |
| `CF_CASH_TIE` | error | 本期 | `cashFlow.endingCash = balanceSheet.assets.cash` | 期望 = `assets.cash`，实际 = `endingCash` |
| `CF_LINK` | error | 本期（`index ≥ 1`） | `previous.cashFlow.endingCash = current.cashFlow.beginningCash` | 期望 = 上一期 `endingCash`，实际 = 本期 `beginningCash` |
| `EQ_ROLLFORWARD` | error | 最后一期 | `endingRetainedEarnings = beginningRetainedEarnings + netProfit - dividends - otherAppropriations` | 期望 = 滚动计算值，实际 = `endingRetainedEarnings` |
| `EQ_ROLLFORWARD_NET_PROFIT` | error | 最后一期 | `equityRollforward.netProfit = 最后一期 incomeStatement.netProfit` | 期望 = 最后一期净利润，实际 = `equityRollforward.netProfit` |
| `EQ_ROLLFORWARD_RETAINED_EARNINGS` | error | 最后一期 | `equityRollforward.endingRetainedEarnings = 最后一期 equity.retainedEarnings` | 期望 = 最后一期留存收益，实际 = `equityRollforward.endingRetainedEarnings` |

### 容差与差异

- 默认 `tolerance = 1`，可通过工具参数覆盖（`0` 允许，负数/非数/`NaN`/`Infinity` 被拒绝）。
- 每条 finding 的 `difference = actual - expected`。
- 等式类（error）在 `|difference| > tolerance + 64 × Number.EPSILON × max(1, |expected|, |actual|)` 时触发：容差为**闭区间**，并额外吸收二进制浮点舍入误差（例如 `0.3 - 0.1 - 0.2` 不会在 `tolerance=0` 时误报）；比较不使用浮点直接判等。
- 提示类（`BS_CASH_EXCEEDS_CURRENT`）在 `cash - current > 同一上界` 时触发。
- 容差同样作用于 `CF_LINK` 与 3 项 `equityRollforward` 检查；`findings` 中会写出触发时的容差值。

## 工作底稿（Markdown）

默认 `format=markdown` 时，`markdown` 字段与 `render` 输出包含：

1. 标题与元信息：主体、币种、期间列表、容差、结论（`clean` / 不干净及 error/warning 计数、检查项总数）。
2. 声明：`本工作底稿仅算术勾稽，不是审计意见/税务结论`。
3. **每期一张表**：`| 报表 | 项目 | 字段 | 金额 |`，覆盖资产负债表（11 行）、利润表（8 行）、现金流量表（6 行）的全部字段。
4. 可选**留存收益滚动表**（`equityRollforward`）：5 行，并注明 `dividends` / `otherAppropriations` 作为减项；标明对应最后一期。
5. **失败项列表**：每条 finding 以 `- **[error|warning] `CODE`**（期间 label）：message` 列示；无 findings 时写明「未发现勾稽差异」。
6. **声明与局限**：仅算术勾稽、非审计意见/税务结论；数据来自输入未经验证；不做货币换算；不做 IFRS/准则解释；未检查项清单。

工作底稿示例（节选；两期、失败项略）：

```markdown
# 三表勾稽工作底稿

- 主体：示例制造有限公司
- 币种：CNY
- 期间：2024、2025（共 2 期）
- 容差：1
- 结论：**不干净**（errors 1，warnings 0；共执行 26 项检查）

> 声明：本工作底稿仅算术勾稽，不是审计意见/税务结论。

## 各期报表数据

### 期间 2025

| 报表 | 项目 | 字段 | 金额 |
| --- | --- | --- | ---: |
| 资产负债表 | 货币资金 | balanceSheet.assets.cash | 140 |
| 资产负债表 | 流动资产合计 | balanceSheet.assets.current | 300 |
| 资产负债表 | 资产总计 | balanceSheet.assets.total | 1,060 |
...

## 失败项

共 1 项（error 1，warning 0）。

- **[error] `BS_BALANCE`**（期间 2025）：资产负债表不平：……期望 1,060，实际 1,110，差异 +50（容差 1）。

## 声明与局限

- 本工作底稿仅算术勾稽，不是审计意见/税务结论；不执行审计、审阅或税务鉴证程序。
- 数据完全来自调用方输入；未执行函证、监盘、凭证抽查等程序，未验证输入的真实性与完整性。
- 不做货币换算；不同币种的数据不可直接相加或比较。
- 不做会计准则（如 IFRS / 中国企业会计准则）解释、科目重分类、合并抵销或披露完整性判断。
- 未检查项：期初留存收益与上一期期末留存收益的衔接、现金流量表补充资料（MVP 范围外）。
```

## 安装与启用（临时 profile 已验证；真实 GUI 未验证）

```sh
# npm 渠道（0.2.3）
dsh plugin --profile web add dsh-fin-statement

# 或本地 tarball 渠道
npm pack
dsh plugin --profile web add ./dsh-fin-statement-0.2.2.tgz
```

2026-12-19：在临时 `DSH_HOME` 的临时 profile 中执行 `dsh plugin --profile smoke add ./dsh-fin-statement-0.2.2.tgz` 安装成功（pnpm 输出 `+ dsh-fin-statement 0.2.3`），并已卸载；`dsh --profile smoke --dump-config` 在 DSH `0.3.0-rc.4` 下成功把本包组合进 profile（`- id: dsh-fin-statement`）。**真实 GUI 会话中的激活与工具调用仍未验证。**

本包是标准 DSH bundle：

- `package.json` 声明 `dsh.manifestVersion: 1` 与 `dsh.bundle.patch: ./cordis.patch.yml`；`cordis.patch.yml` 插入 id/name 为 `dsh-fin-statement` 的 Host 行（`config: {}`，无配置项、无存储、无网络）。
- 通过 DSH 的插件安装入口（Plugin Manager → Add plugin / `install_bundle`）安装本目录或打包产物；具体 profile 激活流程以宿主版本为准。已在临时 DSH profile 中安装/卸载验证（2026-12-16）；真实 GUI 会话中的工具调用未验证。
- `package.json` 的 `exports` 导出 `.`、`./lib/statement.mjs`、`./lib/evidence.mjs`、`./package.json`、`./locale/*.json`、`./icon`；`locale/en.json`、`locale/zh.json` 提供 `meta.title` / `meta.description`，`icon.svg` 为自绘原创图标（36×36，< 1 KiB）。未提供 `meta.detail`，详情页回退到本 README。
- 无 Client/UI 入口；无 `Config` schema（无配置项）。无 `ctx.provide` 服务；库 API 可直接从 `./lib/statement.mjs` 或包根导入。

## 安全、权限与遥测

- **能力面**：host-only 插件，仅注册一个模型可见工具 `fin_statement_check`；无 Client/UI 入口、无后台/子进程、无配置项（`config: {}`）、无持久化、无 `ctx.provide` 服务。
- **文件 / 网络 / 模型**：插件代码不导入文件系统、HTTP、网络或子进程模块，不发网络请求、不调用模型、不读写文件；仅 `lib/evidence.mjs` 导入 `node:crypto` 做 SHA-256。独立 CLI 只读取 `--file` 指定的输入文件，并仅在显式 `--out` / `--evidence-out` 时写指定路径，拒绝覆盖输入或输入/输出同路径。
- **遥测**：无遥测、无崩溃上报、无使用统计，不向 PerryLink 或任何第三方发送数据；无外部资源加载。
- **权限**：不申请/调用宿主权限服务或文件/网络能力；工具是否可被调用由宿主的工具策略/审批层决定。本插件没有自己的访问控制或 DLP 层。
- **数据与隐私**：工具参数与结果（含底稿）会进入 DSH 会话记录并由宿主持久化；主体名、期间标签与金额均属会话数据，请勿在输入中放入不必要的敏感信息。本插件不做脱敏、加密或 DLP。
- **非官方与认证**：社区插件，**不是 DeepSeek 官方插件**，未经官方审核、认证或安全审计；不声称已进入官方市场或获得官方背书。SHA-256 证据清单只绑定生成时刻的输入/底稿字节一致性，不是可信时间戳、数字签名或审计意见，也不验证输入真实性。
- **依赖与构建**：Apache-2.0、零运行时依赖、无构建步骤、无安装脚本；`0.2.3` 首包为手工 token 发布，**无 provenance**。

## CLI

```sh
node bin/dsh-fin-statement.mjs validate --file statements.json
node bin/dsh-fin-statement.mjs check --file statements.json --format json
node bin/dsh-fin-statement.mjs check --file statements.json --tolerance 0.01 --out workpaper.md
node bin/dsh-fin-statement.mjs check --file statements.json --out workpaper.md --evidence-out evidence.json --at 2026-12-18T00:00:00Z
```

`check` 退出码：0 = 输入有效且无 findings；2 = 输入有效但有 findings；1 = 输入/参数错误。`validate` 退出码 0 表示输入形状有效，1 表示无效。

## 证据清单（evidence manifest）

`check --out <底稿> --evidence-out <清单>` 在写完底稿后写出确定性证据清单，绑定本次检查实际读取的输入字节与写出的底稿字节。`--evidence-out` 需要同时给 `--out`；`--at` 可固定时间戳（缺省用本地时钟）；`--at` 需要 `--evidence-out`。相同输入、相同路径与相同 `--at` 得到逐字节相同的清单。

```json
{
  "schema": "dsh-fin-statement/evidence/v1",
  "hash_algorithm": "sha256",
  "tool": { "name": "dsh-fin-statement", "version": "0.2.3" },
  "generated_at": "2026-12-18T00:00:00.000Z",
  "inputs": [{ "role": "statements", "path": "statements.json", "bytes": 1234, "sha256": "…" }],
  "outputs": [{ "role": "workpaper", "path": "workpaper.md", "format": "markdown", "bytes": 5678, "sha256": "…" }],
  "result": { "ok": true, "clean": true, "errors": 0, "warnings": 0, "findings": 0, "periods": 1, "tolerance": 1 },
  "boundary": {
    "statement": "This manifest records the SHA-256 digests of the input statements and the workpaper produced by a deterministic arithmetic tie-out. It is not an audit opinion, attestation, tax conclusion, or accounting-standard interpretation, and it is not a trusted timestamp or digital signature. No model or network is used, and the input file is not modified.",
    "disclaimer": "仅算术勾稽，不是审计意见/税务结论",
    "deterministic_checks": true,
    "network": false,
    "model_calls": false,
    "writes_input": false,
    "timestamp_source": "caller-supplied ISO-8601 value (--at) or local clock; not a trusted timestamp"
  }
}
```

- 输入 SHA-256 与实际解析的字节来自同一次读取；底稿 SHA-256 与写入文件的输出一致；`result` 记录结论、error/warning 数、findings 数、期间数与生效容差。
- 清单中的时间来自 `--at` 或本机时钟；清单**不是**可信时间戳、数字签名、审计意见、鉴证或税务结论。它是独立 JSON，可随审计记录归档或转交 audit-log/IR，但不绑定特定产品 schema。
- 不调用模型/网络、不写输入文件；CLI 拒绝 `--out` / `--evidence-out` 指向输入文件，也拒绝两者同路径。底稿有 findings 时仍写出并与退出码 2 一致；输入无效时不写任何文件。
- 工具 `fin_statement_check` 自身不写文件，不生成证据清单；证据清单仅由 CLI（或库 API）按调用方指定的路径生成。

## 库 API（可嵌入，无工具依赖）

```js
import { checkStatements } from 'dsh-fin-statement/lib/statement.mjs' // 或从包根导入
import { buildEvidenceManifest, renderEvidenceJson } from 'dsh-fin-statement/lib/evidence.mjs'

const result = checkStatements(statements, { tolerance: 1, format: 'markdown' })
// result: { ok, entity, currency, periodCount, findings, summary, clean, markdown? }
```

| 导出 | 说明 |
|---|---|
| `checkStatements(statements, options?)` | 校验 + 检查 + 渲染；永远不抛异常，错误返回 `{ok:false, error}`。 |
| `validateStatements(statements)` | 校验并归一化输入，返回 `{ok:true, model}` 或 `{ok:false, error}`。 |
| `evaluateChecks(model, options?)` | 对已校验模型执行检查，返回 `{findings, summary, clean, totalChecks}`。 |
| `renderWorkpaper(model, evaluation, options?)` | 渲染工作底稿 Markdown（纯函数）。 |
| `normalizeOptions(options)` | 归一化 `tolerance` / `format`。 |
| `formatAmount(value)` | 确定性千分位格式化（不依赖 locale）。 |
| `CHECK_CODES` / `DEFAULT_TOLERANCE` / `DISCLAIMER` / `MAX_MAGNITUDE` / `WORKPAPER_TITLE` | 常量。 |
| `buildEvidenceManifest({input, workpaper, result, toolVersion, generatedAt, tolerance})` | 用调用方提供的输入/底稿字节构造证据清单（SHA-256）；不读写文件、不联网。 |
| `renderEvidenceJson(manifest)` | 以稳定 2 空格缩进序列化清单，末尾带换行。 |
| `sha256Hex(data)` / `normalizeTimestamp(value)` | SHA-256 十六进制摘要 / ISO-8601 时间戳归一化。 |
| `EVIDENCE_SCHEMA` / `EVIDENCE_HASH_ALGORITHM` / `EVIDENCE_TOOL_NAME` | 证据清单常量。 |

库不读写文件、不发网络请求、不修改传入对象；`lib/evidence.mjs` 只对调用方传入的字节做哈希。

## 局限（明确不做的事）

- **不是审计意见 / 审阅结论 / 税务结论**：仅做算术勾稽；不执行函证、监盘、凭证抽查、分析程序，不评价错报性质、重要性或舞弊风险。
- **不做货币换算**：不做汇率、外币折算或不同币种报表的比较；本工具仅在调用方给定的单一币种口径内核对。
- **不做会计准则解释**：不做 IFRS / 中国企业会计准则的适用性判断、科目重分类、合并抵销、列报与披露完整性检查；输入字段是简化的三表口径。
- **不做 AI 写财报**：不生成或修改报表数字，只核对调用方输入并生成底稿。
- **仅覆盖上表 15 项勾稽**：不检查期初留存收益与上一期期末留存收益的衔接、现金流量表补充资料、附注数据、分部/合并数据、期初现金与上期期末现金以外的跨表关系；`cash ≤ current` 之外的符号/合理性检查也不做（数据可为负）。
- **输入真实性不验证**：所有数字来自调用方；不做来源校验、函证或与原始凭证/总账的比对。
- **容差为单一全局值**：不支持按检查项/科目分别设置容差；默认 `1` 对绝对金额较大的报表较宽松，必要时请显式传 `tolerance`（如 `0` 或 `0.01`）。
- **数值范围**：数值须为有限数且绝对值 ≤ `1e300`；超出按输入错误拒绝，以避免求和/求差溢出导致输出不可序列化。
- **工作底稿是纯文本 Markdown**：不生成 Excel/PDF，不做多语言切换（底稿为中文）；工具调用与库不写文件，只有 CLI 在显式 `--out` / `--evidence-out` 时写出指定路径。
- **证据清单只绑定字节一致性**：SHA-256 证明输入与底稿在生成时一致，不验证输入来源、真实性或完整性，不替代函证/监盘；清单时间不是可信时间戳，清单没有数字签名；未与任何具体 audit-log/IR 产品联调。
- 无 MCP、无持久化、无历史版本对比；每次调用独立、无状态。提供独立 CLI（`bin/dsh-fin-statement.mjs`）。

## 测试

```sh
npm test
# 等价于
node --test tests/*.test.mjs
```

覆盖：有效单期/多期（含/不含 `equityRollforward`）报表 clean；负数金额；15 个 finding code 逐项可检出（方程类隔离验证）且 `expected/actual/difference/period` 正确；`BS_CASH_EXCEEDS_CURRENT` 为 warning；默认容差 `1` 与边界（恰好 1 通过、1.0001 失败、50 容差覆盖）；`tolerance=0` 下浮点舍入不误报而真实小数差异可检出；多期 `CF_LINK` 现金衔接与容差；`equityRollforward` 三项检查及「最后一期」归属；缺字段/非数字/非有限数/空 `periods`/非法 `label`/`entity`/`currency`/`rollforward`/超范围数值的路径化错误与错误条数上限；未知字段忽略；`null` 可选字段；`format=json` 省略 `markdown`；Markdown 工作底稿结构（每期一张表、行数、失败项、声明与局限、换行清洗）；CLI `check`/`validate` 与 `--help`；证据清单：输入/底稿 SHA-256、工具版本、时间戳归一化、边界字段、findings 摘要、JSON 格式、`--at` 可复现、无效输入不写文件、选项依赖与输入/输出同路径拒绝；工具参数/输出 schema 与 DSH schema 子集一致性及输出值校验；插件注册/注销；manifest、`cordis.patch.yml`、locale、icon 与 README 一致性。

实际结果（2026-12-18，Node `v24.22.3`，`node --test tests/*.test.mjs`）：

```text
ℹ tests 62
ℹ pass 62
ℹ fail 0
```

## 验证与未验证（MVP 边界）

本地已验证：

- `node --test tests/*.test.mjs`：62/62 通过；`npm pack --dry-run` 列出 13 个文件（LICENSE、README.md、README-en.md、CHANGELOG.md、bin/dsh-fin-statement.mjs、cordis.patch.yml、icon.svg、index.js、lib/evidence.mjs、lib/statement.mjs、locale/en.json、locale/zh.json、package.json），无运行时依赖、无构建步骤。
- CLI 合成样例端到端：`check --out workpaper.md --evidence-out evidence.json --at …` 写出底稿与证据清单，清单中的输入/底稿 SHA-256 与实际文件一致，输入文件未被修改；固定 `--at` 时两次运行清单逐字节一致。
- 2026-12-18：用 DSH checkout（`dsh-v0.3.0-rc.4-258-g9e7a095561`，rc.4 之后）的 `assertSupportedJsonSchema` 校验工具参数与输出 schema；用 `validateJsonSchemaValue` 校验 6 类代表性输出（clean markdown、多期+滚动表、error+warning、format=json、缺 `statements`、非法 `tolerance`）全部通过。
- 2026-12-18：用 checkout 的 vendored Cordis 4.2.1 运行时（`root.provide('tools', …)` + `root.plugin({name, inject, apply})`）挂载插件：`fin_statement_check` 注册成功、执行返回 clean、`root.fiber.dispose()` 后注册被清理。
- `engines.dsh: >=0.2.1-0 <0.4.0-0 || >=0.3.0-0 <0.4.0-0` 按 DSH 的 semver 规则（`includePrerelease: true`；strict 亦通过）命中 `0.3.0-rc.4` / `0.3.0` / `0.3.9` / `0.2.1-0`，拒绝 `0.4.0-0` / `0.4.0`。
- `engines.node: ^22.19.0 || >=24.0.0` 按 semver 命中 22.19.0+ 与 24.x+；本机实际运行环境为 Node `v24.22.3`。
- 2026-12-19：首次发布 npm `0.2.3`（手工 token，无 provenance）；临时 profile 安装/卸载 smoke 与 `dsh --profile smoke --dump-config`（DSH `0.3.0-rc.4`）通过；`npm pack` 产物含 `README-en.md` 与 `CHANGELOG.md`。

**未验证 / 未包含**：

- **未在运行中的真实 DSH GUI 安装/激活**：已验证临时 profile 的安装/卸载；未验证插件卡片、详情页、locale/icon 渲染效果与重启/HMR 行为（图标与 locale 仅做静态结构检查）。
- **未在 Node 22 运行时实测**（仅在 Node `v24.22.3` 上运行；代码未使用 24 专属 API，但未实跑）；未在 Windows / 其他平台实测。
- 未在运行中的真实 DSH profile 激活；未在 `0.3.0-rc.4` 之外的 DSH 版本实跑；`>=0.2.1-0 <0.4.0-0 || >=0.3.0-0 <0.4.0-0` 只是声明范围与 semver 计算。
- 未做性能/超大输入基准（例如数百期报表的工作底稿体积）；未做模糊测试。
- 未实现 Excel/CSV 导入、科目映射、币种换算、准则判断、审计意见等；均属明确范围外。
- 证据清单未接入真实 audit-log/IR 产品、未做数字签名/可信时间戳；`audit-log/IR` 兼容仅指独立 JSON 可归档转交。

## License

Apache-2.0（见 [LICENSE](LICENSE)）。本项目与 DeepSeek 官方无关联（not affiliated with DeepSeek）。
