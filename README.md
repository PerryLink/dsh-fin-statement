<div align="center">

# dsh-fin-statement

**面向 DSH 0.4.x 的确定性财务三表算术勾稽与工作底稿插件**

DSH 0.4.x · v0.2.8 · Pure JS · 零配置

**简体中文** · [English](README-en.md) · [繁體中文](README-zh-TW.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

</div>

`dsh-fin-statement`（Cordis ID：`perrylink-fin-statement`）是纯 JS 零依赖的确定性三表算术勾稽插件，注册宿主工具 `fin_statement_check`，并提供独立离线 CLI（`dsh-fin-statement`）与纯函数库 API（`lib/statement.mjs`、`lib/evidence.mjs`），覆盖资产负债表、利润表与现金流量表共 15 项确定性检查、Markdown 工作底稿及 CLI SHA-256 证据清单。

## 核心能力

- **15 项确定性三表勾稽**：覆盖资产负债表（5 项，含 `BS_CASH_EXCEEDS_CURRENT` 警告）、利润表（3 项）、现金流量表（3 项）、跨期现金衔接（`CF_LINK`）与最后一期可选留存收益滚动表（`equityRollforward`，3 项）；校验时忽略未知字段。
- **浮点安全容差判定**：采用闭区间容差并吸收 `64 × Number.EPSILON × max(1, |expected|, |actual|)` 二进制舍入误差，支持 `tolerance = 0` 精确小数比对。
- **结构化工作底稿输出**：默认（`format: "markdown"`）生成含主体元信息、每期三表数据、差异明细与范围声明的 Markdown 底稿，也可切换 `format: "json"` 输出结构化结果。
- **独立 CLI 与 SHA-256 证据清单**：CLI 提供 `validate` / `check` 子命令（退出码 `0` 无差异 / `2` 有差异 / `1` 输入错误），显式 `--out` + `--evidence-out` 可生成逐字节可复现的 `dsh-fin-statement/evidence/v1` 证据清单。

## 入口一览

| 入口 | 名称 | 说明 |
| --- | --- | --- |
| DSH 工具 | `fin_statement_check` | 接收 `statements`、`tolerance`、`format`，返回勾稽结果与 Markdown 底稿（无状态、零落盘）。 |
| 独立 CLI | `dsh-fin-statement` | 提供 `validate` / `check` 子命令，支持导出工作底稿与 SHA-256 证据清单。 |
| 库 API | `lib/statement.mjs` / `lib/evidence.mjs` | 导出 `checkStatements`、`validateStatements`、`renderWorkpaper`、`buildEvidenceManifest` 等纯函数。 |

## 安装

环境要求：DSH `>=0.3.0-rc.4 <0.4.0-0 || >=0.4.0-alpha.1 <0.5.0-0`，Node.js `^24.22.3 || >=26.13.1`（纯 ESM，零运行时依赖）。

```bash
dsh plugin --profile <name> add dsh-fin-statement
```

## 配置说明

本插件采用零配置设计，无 Schemastery `Config` 配置项（`cordis.patch.yml` 中 `config: {}`），无环境变量或本地持久化目录。15 项检查代码、输入 Schema 与 CLI 参数详见 [docs/configuration.md](docs/configuration.md)。

## 安全与隐私边界

- **纯离线、零外联、零模型调用**：插件本体不导入网络、子进程或文件系统模块（仅 `lib/evidence.mjs` 使用 `node:crypto` 计算 SHA-256）；工具调用零落盘，独立 CLI 仅在显式指定 `--out` / `--evidence-out` 时写文件且拒绝覆盖输入。
- **仅算术勾稽，非审计或税务结论**：不生成财报数字、不做货币换算、不做 IFRS 或中国企业会计准则解释、不验证输入数据真实性，也不替代审计意见、审阅或税务鉴证。
- **范围与会话提示**：`tolerance` 为全局单一值，SHA-256 清单仅证明字节一致性而非数字签名；工具输入输出会随 DSH 会话记录保存，请避免放入非必要敏感信息。

## 文档与许可证

- 中文市场说明：[docs/MARKET-zh.md](docs/MARKET-zh.md)
- English Market Brief: [docs/MARKET-en.md](docs/MARKET-en.md)
- 截图分镜与采集规划：[docs/SCREENSHOT-STORYBOARD.md](docs/SCREENSHOT-STORYBOARD.md)
- 详细配置与家族生态：[docs/configuration.md](docs/configuration.md) · [docs/family.md](docs/family.md)
- 许可证：Apache-2.0，见 [LICENSE](LICENSE)。本插件为社区作品，与 DeepSeek 官方无关。
