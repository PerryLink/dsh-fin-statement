# dsh-fin-statement

[![License](https://img.shields.io/badge/license-Apache%202.0-blue.svg)](LICENSE) [![DSH plugin](https://img.shields.io/badge/dsh--plugin-✅-green)](https://github.com/topics/dsh-plugin)

[English](README-en.md)

面向 DeepSeek Harness（DSH）的确定性三表算术勾稽与工作底稿插件（纯 JS、零运行时依赖），提供资产负债表、利润表与现金流量表 15 项勾稽检查、Markdown 工作底稿生成，以及独立 CLI 的 SHA-256 证据清单输出。

## 简介

`dsh-fin-statement` 是 host-only 纯 JS 插件，注册单个工具 `fin_statement_check`，同时提供独立离线 CLI（`dsh-fin-statement`）与可嵌入的库 API（`lib/statement.mjs`、`lib/evidence.mjs`）。对单期或多期三表数据执行确定性算术勾稽（含可选留存收益滚动表 `equityRollforward`），相同输入始终产出完全一致的 findings、汇总计数与 Markdown 工作底稿；独立 CLI 还可在显式指定 `--out` 与 `--evidence-out` 时输出绑定输入与底稿字节的 SHA-256 证据清单。

## 快速上手

1. 在 DSH profile 中安装插件：

```bash
dsh plugin --profile web add dsh-fin-statement
```

2. 使用独立 CLI 校验并生成工作底稿与 SHA-256 证据清单：

```bash
node bin/dsh-fin-statement.mjs validate --file statements.json
node bin/dsh-fin-statement.mjs check --file statements.json --tolerance 0.01 --out workpaper.md --evidence-out evidence.json
```

3. 或在 DSH 会话中直接发一条只读验活指令（例如：“用 `fin_statement_check` 按 `tolerance: 0.01` 勾稽这份三表 JSON 并输出 Markdown 底稿”），传入 `statements` 对象及可选 `tolerance`（默认 `1`，分位精确核对请设为 `0.01`）、`format`（`"markdown"` 或 `"json"`）。


### 从 DSH Desktop 市场安装

所有 PerryLink 插件均可在 DSH Desktop 内置市场中浏览：**市场 → 来源 → 添加来源 → 粘贴** `https://perrylink-dsh-catalog.perrylink.workers.dev/catalog-source.json` **→ 选中**。安装仍需通过市场的 npm 身份校验与你的确认。

## 核心能力

- **15 项确定性三表勾稽**：覆盖资产负债表（5 项，含 `BS_CASH_EXCEEDS_CURRENT` 警告）、利润表（3 项）、现金流量表（3 项）、跨期现金衔接（`CF_LINK`）与最后一期留存收益滚动表（3 项）。
- **浮点安全容差判定**：采用闭区间容差并吸收 `64 × Number.EPSILON × max(1, |expected|, |actual|)` 二进制舍入误差，支持 `tolerance = 0` 精确小数比对。
- **结构化工作底稿输出**：默认生成含主体元信息、每期完整三表数据、失败项明细与声明局限的纯文本 Markdown 底稿；亦可切换 `format: "json"` 输出结构化结果。
- **独立 CLI 与 SHA-256 证据清单**：CLI 支持 `validate` 与 `check` 子命令，并在显式 `--out` + `--evidence-out`（可选 `--at` 固定时间戳）下生成逐字节可复现的 `dsh-fin-statement/evidence/v1` 证据清单。
- **零依赖纯函数库 API**：导出 `checkStatements`、`validateStatements`、`evaluateChecks`、`renderWorkpaper`、`buildEvidenceManifest` 等函数，永不向宿主抛未捕获异常。

## 工作原理

调用 `fin_statement_check` 时，插件先对输入 `statements` 执行严格类型与有限数值校验（绝对值 ≤ `1e300`，允许负数，忽略未知字段），随后按固定顺序逐期执行 11 项基础检查，多期时追加 `CF_LINK` 衔接检查，提供 `equityRollforward` 时追加 3 项留存收益滚动检查，最后汇总 `{ ok, entity, currency, periodCount, findings, summary, clean, markdown? }`。`ok: true` 表示输入合法并完成检查，`clean: true` 表示零 error 且零 warning。

## 命令、工具与界面

插件注册 1 个宿主工具与 1 个独立 CLI，无自定义 Web UI：

| 入口 | 名称 | 说明 |
| --- | --- | --- |
| DSH 工具 | `fin_statement_check` | 接收 `statements`、`tolerance`、`format`，返回勾稽结果与 Markdown 工作底稿（不写盘） |
| 独立 CLI | `dsh-fin-statement` | 提供 `validate` / `check` 子命令，退出码 `0`（clean）/ `2`（有 findings）/ `1`（输入错误） |

完整 15 项检查代码、输入 Schema、CLI 参数与库 API 清单见 [docs/configuration.md](docs/configuration.md)。

## 配置

本插件无 Schemastery `Config` 配置项（`cordis.patch.yml` 中 `config: {}`），无环境变量或本地持久化目录。详细工具参数与容差规则见 [docs/configuration.md](docs/configuration.md)。

## 安全边界、权限与已知限制

- **纯离线、零外联、零模型调用**：插件本体不导入网络、子进程或文件系统模块（仅 `lib/evidence.mjs` 使用 `node:crypto` 计算 SHA-256）；工具调用自身零落盘，独立 CLI 仅在显式 `--out` / `--evidence-out` 时写文件且拒绝覆盖输入或两路径相同。
- **仅算术勾稽，非审计或税务结论**：不生成财报数字、不做货币换算、不做 IFRS 或中国企业会计准则解释、不验证输入数据真实性，也不替代审计意见、审阅或税务鉴证。
- **范围边界**：不检查多期之间期初与上期期末留存收益衔接，不检查现金流量表补充资料与报表附注；`tolerance` 为全局单一值，不支持分科目设置；SHA-256 证据清单仅证明字节一致性，非可信时间戳或数字签名。
- **会话数据提示**：工具输入与输出会随 DSH 会话记录保存，请勿在输入中放入非必要的敏感信息。

## 兼容性

<!-- automd:compat -->
Node `^24.22.3 || >=26.13.1` · DSH `>=0.4.0-rc.1 <0.5.0-0`（已适配 `0.4.1-alpha.1` PTC 默认模式） · License: Apache-2.0
<!-- /automd:compat -->

<!-- automd:npm-downloads -->
> npm 累计下载量：**535**（2026-12-19 至 2026-12-21，[官方 API 核验](https://api.npmjs.org/downloads/point/2026-12-19:2026-12-21/dsh-fin-statement)；npm 官方口径，含 CI/镜像/爬虫）
<!-- /automd:npm-downloads -->

纯 ESM 实现，零运行时第三方依赖，无构建步骤。

## 扩展与进阶

- **嵌入 Node.js 流水线**：直接从 `dsh-fin-statement/lib/statement.mjs` 与 `dsh-fin-statement/lib/evidence.mjs` 导入纯函数，嵌入企业内部校验脚本或 CI 流水线。
- **作为月结工作台核心引擎**：搭配 `dsh-finclose-workbench`、`dsh-finops-suite` 与 `dsh-deliverables`，形成端到端只读月结核对与底稿交付链路。

## FAQ

**`ok: true` 是否代表三表完全勾稽通过？**
不是。`ok: true` 仅表示输入格式合法且检查已完整执行；只有当 `clean: true`（即 `summary.errors === 0 && summary.warnings === 0`）时才代表未发现勾稽差异。

**为什么 `tolerance: 0` 时 `0.3 - 0.1 - 0.2` 不会误报？**
比较逻辑在容差之上额外加入 `64 × Number.EPSILON × max(1, |expected|, |actual|)` 的浮点舍入吸收项，避免二进制浮点表示误差引发误报，同时仍能捕获真实小数差异。

**`fin_statement_check` 工具会自动写证据清单到磁盘吗？**
不会。工具调用完全无状态且零落盘；如需输出工作底稿文件与 SHA-256 证据清单，请使用独立 CLI（`--out` + `--evidence-out`）或调用 `buildEvidenceManifest` 库函数。

## 生态与互操作

`dsh-fin-statement` 是 PerryLink DSH 财务套件中的核心三表勾稽组件，可作为 `dsh-finops-suite` 的可选第五件，并与 `dsh-finclose-workbench`、`dsh-fin-sources`、`dsh-deliverables` 协同工作。完整插件清单见 [docs/family.md](docs/family.md)。

## 开发与许可证

```bash
npm test
# 或
node --test tests/*.test.mjs
```

基于 [Apache-2.0](LICENSE) 许可证发布。本插件为社区作品，与 DeepSeek 官方无关。

<!-- automd:footer -->
<!-- /automd:footer -->
