# dsh-fin-statement 截图分镜与采集规划

> 约定：本仓库仅在 `docs/SCREENSHOT-STORYBOARD.md` 中规划真实 1440×900 脱敏截图方案；在真实 PNG 落盘前，不在 11 语 README 中嵌入占位 `<img>`。

## 采集目录与分辨率

- 临时采集目录：`C:\dshcap\dsh-fin-statement\`
- 统一分辨率：`1440×900`（PNG，使用合成三表 JSON 样例）

## 分镜清单

| 编号 | 文件名建议 | 场景与画面焦点 | 脱敏要求 |
| --- | --- | --- | --- |
| Shot 1 | `01-tieout-clean-workpaper.png` | DSH 会话调用 `fin_statement_check`（`tolerance: 0.01`）展示 `clean: true` 与完整 Markdown 三表底稿 | 使用虚构主体名（如 `Acme Demo Co.`）与合成数字 |
| Shot 2 | `02-imbalance-findings.png` | 对故意构造的不平衡三表执行勾稽，高亮 `BS_BALANCE` / `CF_LINK` 差异明细与定位字段 | 仅合成测试数据，无真实企业财报 |
| Shot 3 | `03-cli-evidence-manifest.png` | 终端运行 `dsh-fin-statement check --out workpaper.md --evidence-out evidence.json`，展示退出码与 SHA-256 证据清单 | 脱敏本机路径与用户名 |
