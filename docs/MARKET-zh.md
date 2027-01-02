# dsh-fin-statement 市场介绍（中文）

## 一句话定位

面向 DSH 0.4.x 的确定性财务三表算术勾稽与工作底稿插件（零依赖纯 JS），覆盖 15 项勾稽规则、Markdown 工作底稿与独立 CLI SHA-256 证据清单。

## 核心痛点与解决方式

- **手工核对三表勾稽耗时且易漏**：单次调用即可完成资产负债表（5 项）、利润表（3 项）、现金流量表（3 项）、跨期现金衔接（`CF_LINK`）与最后一期留存收益滚动表（3 项）共 15 项确定性检查。
- **二进制浮点误差引发误报**：采用闭区间容差并吸收 `64 × Number.EPSILON × max(1, |expected|, |actual|)` 舍入误差，支持 `tolerance = 0` 精确小数比对。
- **底稿与证据难以复现**：默认输出结构化 Markdown 工作底稿，独立 CLI 支持 `--out` + `--evidence-out` 生成逐字节可复现的 `dsh-fin-statement/evidence/v1` SHA-256 证据清单。

## 关键入口

- **DSH 工具**：`fin_statement_check`（无状态、零落盘，返回 `ok` / `clean` / `findings` / `summary` / `markdown`）。
- **独立 CLI**：`dsh-fin-statement`（`validate` / `check` 子命令，退出码 `0` 无差异 / `2` 有差异 / `1` 输入错误）。
- **纯函数库 API**：`lib/statement.mjs` 与 `lib/evidence.mjs`，可直接嵌入 Node.js 校验流水线。

## 安全与范围边界

- **100% 本地离线、零外联、零模型调用**：工具调用零落盘；CLI 仅在显式参数下写文件且拒绝覆盖输入文件。
- **非审计/税务意见**：仅执行算术勾稽，不生成财报数字、不做准则解释，不替代审计鉴证或税务结论。
