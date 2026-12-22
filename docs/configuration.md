# dsh-fin-statement 配置、工具参数与参考

## 插件配置项

本插件为 host-only 纯 JS 插件，无 Schemastery `Config` 配置项（`cordis.patch.yml` 中 `config: {}`），无持久化目录，无环境变量，无运行时第三方依赖。

## 工具参数（`fin_statement_check`）

| 参数 | 类型 | 必填 | 默认值 | 说明 |
| --- | --- | --- | --- | --- |
| `statements` | object | 是 | — | 三表输入对象（含 `entity`、`currency`、`periods[]`、可选 `equityRollforward`） |
| `tolerance` | number | 否 | `1` | 非负有限数容差；`\|实际 - 期望\| ≤ 容差 + 64 × Number.EPSILON × max(1, \|期望\|, \|实际\|)` 视为一致 |
| `format` | `"markdown"` \| `"json"` | 否 | `"markdown"` | `markdown` 返回工作底稿字段 `markdown`；`json` 省略 `markdown` 并以格式化 JSON 渲染 |

### 输入 Schema 约束

- `periods` 至少 1 期，按时间从早到晚排列；每期必填 `label`（非空字符串）、`balanceSheet`（`assets`: `cash`/`current`/`nonCurrent`/`total`；`liabilities`: `current`/`nonCurrent`/`total`；`equity`: `shareCapital`/`retainedEarnings`/`other`/`total`）、`incomeStatement`（`revenue`/`cost`/`operatingExpenses`/`operatingProfit`/`nonOperatingNet`/`profitBeforeTax`/`incomeTax`/`netProfit`）、`cashFlow`（`operating`/`investing`/`financing`/`netIncrease`/`beginningCash`/`endingCash`）。
- 所有数值字段必须为有限数且绝对值 ≤ `1e300`（允许负数）；`null`、字符串、布尔、`NaN`/`Infinity` 均拒绝并返回 `{ ok: false, error }`（带 JSON 路径，最多展示 12 条）。
- 可选 `equityRollforward`（`beginningRetainedEarnings`、`netProfit`、`dividends`、`otherAppropriations`、`endingRetainedEarnings`）绑定 `periods` 最后一期。
- 未知字段允许并静默忽略。

## 15 项勾稽检查代码

| 代码 | 级别 | 期间 | 勾稽等式 / 条件 |
| --- | --- | --- | --- |
| `BS_ASSETS_TOTAL` | error | 本期 | `assets.total = assets.current + assets.nonCurrent` |
| `BS_CASH_EXCEEDS_CURRENT` | warning | 本期 | `assets.cash ≤ assets.current` |
| `BS_LIABILITIES_TOTAL` | error | 本期 | `liabilities.total = liabilities.current + liabilities.nonCurrent` |
| `BS_EQUITY_TOTAL` | error | 本期 | `equity.total = shareCapital + retainedEarnings + other` |
| `BS_BALANCE` | error | 本期 | `assets.total = liabilities.total + equity.total` |
| `IS_OPERATING_PROFIT` | error | 本期 | `operatingProfit = revenue - cost - operatingExpenses` |
| `IS_PROFIT_BEFORE_TAX` | error | 本期 | `profitBeforeTax = operatingProfit + nonOperatingNet` |
| `IS_NET_PROFIT` | error | 本期 | `netProfit = profitBeforeTax - incomeTax` |
| `CF_NET_INCREASE` | error | 本期 | `netIncrease = operating + investing + financing` |
| `CF_ENDING_CASH` | error | 本期 | `endingCash = beginningCash + netIncrease` |
| `CF_CASH_TIE` | error | 本期 | `cashFlow.endingCash = balanceSheet.assets.cash` |
| `CF_LINK` | error | 相邻期（`index ≥ 1`） | `previous.cashFlow.endingCash = current.cashFlow.beginningCash` |
| `EQ_ROLLFORWARD` | error | 最后一期 | `endingRetainedEarnings = beginningRetainedEarnings + netProfit - dividends - otherAppropriations` |
| `EQ_ROLLFORWARD_NET_PROFIT` | error | 最后一期 | `equityRollforward.netProfit = 最后一期 incomeStatement.netProfit` |
| `EQ_ROLLFORWARD_RETAINED_EARNINGS` | error | 最后一期 | `equityRollforward.endingRetainedEarnings = 最后一期 equity.retainedEarnings` |

## 独立 CLI 与退出码

```bash
node bin/dsh-fin-statement.mjs validate --file statements.json
node bin/dsh-fin-statement.mjs check --file statements.json --format json
node bin/dsh-fin-statement.mjs check --file statements.json --tolerance 0.01 --out workpaper.md
node bin/dsh-fin-statement.mjs check --file statements.json --out workpaper.md --evidence-out evidence.json --at 2026-12-18T00:00:00Z
```

- `check` 退出码：`0` = 输入有效且 `clean: true`；`2` = 输入有效但存在 findings；`1` = 输入或参数错误。
- `validate` 退出码：`0` = 输入形状有效；`1` = 无效。
- `--evidence-out` 需配合 `--out` 使用，`--at` 需配合 `--evidence-out` 使用；CLI 拒绝 `--out` 或 `--evidence-out` 指向输入文件，也拒绝二者同路径。

## 库 API 导出

- `dsh-fin-statement` / `dsh-fin-statement/lib/statement.mjs`：`checkStatements`、`validateStatements`、`evaluateChecks`、`renderWorkpaper`、`normalizeOptions`、`formatAmount`、`CHECK_CODES`、`DEFAULT_TOLERANCE`、`DISCLAIMER`、`MAX_MAGNITUDE`、`WORKPAPER_TITLE`。
- `dsh-fin-statement/lib/evidence.mjs`：`buildEvidenceManifest`、`renderEvidenceJson`、`sha256Hex`、`normalizeTimestamp`、`EVIDENCE_SCHEMA`、`EVIDENCE_HASH_ALGORITHM`、`EVIDENCE_TOOL_NAME`。
