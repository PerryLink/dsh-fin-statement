<div align="center">

# dsh-fin-statement

**面向 DSH 0.4.x 的確定性財務三表算術勾稽與工作底稿外掛**

DSH 0.4.x · v0.2.8 · Pure JS · 零配置

[简体中文](README.md) · [English](README-en.md) · **繁體中文** · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

</div>

`dsh-fin-statement`（Cordis ID：`perrylink-fin-statement`）是純 JS 零依賴的確定性三表算術勾稽外掛，註冊宿主工具 `fin_statement_check`，並提供獨立離線 CLI（`dsh-fin-statement`）與純函式庫 API（`lib/statement.mjs`、`lib/evidence.mjs`），涵蓋資產負債表、損益表與現金流量表共 15 項確定性檢查、Markdown 工作底稿及 CLI SHA-256 證據清單。

## 核心能力

- **15 項確定性三表勾稽**：涵蓋資產負債表（5 項，含 `BS_CASH_EXCEEDS_CURRENT` 警告）、損益表（3 項）、現金流量表（3 項）、跨期現金銜接（`CF_LINK`）與最後一期可選保留盈餘滾動表（3 項）。
- **浮點安全容差判定**：採閉區間容差並吸收 `64 × Number.EPSILON × max(1, |expected|, |actual|)` 捨入誤差，支援 `tolerance = 0` 精確小數比對。
- **結構化工作底稿輸出**：預設產生含主體資訊、每期三表資料與差異明細的 Markdown 底稿，亦可切換 `format: "json"`。
- **獨立 CLI 與 SHA-256 證據清單**：CLI 支援 `validate` / `check` 子命令（退出碼 `0` 無差異 / `2` 有差異 / `1` 輸入錯誤），搭配 `--out` + `--evidence-out` 輸出逐位元組可重現的 SHA-256 證據清單。

## 入口一覽

| 入口 | 名稱 | 說明 |
| --- | --- | --- |
| DSH 工具 | `fin_statement_check` | 接收 `statements`、`tolerance`、`format`，回傳勾稽結果與 Markdown 底稿（無狀態、零落盤）。 |
| 獨立 CLI | `dsh-fin-statement` | 提供 `validate` / `check` 子命令，支援匯出工作底稿與 SHA-256 證據清單。 |
| 函式庫 API | `lib/statement.mjs` / `lib/evidence.mjs` | 匯出 `checkStatements`、`validateStatements`、`renderWorkpaper`、`buildEvidenceManifest` 等純函式。 |

## 安裝

環境需求：DSH `>=0.3.0-rc.4 <0.4.0-0 || >=0.4.0-alpha.1 <0.5.0-0`，Node.js `^24.22.3 || >=26.13.1`（純 ESM，零執行期依賴）。

```bash
dsh plugin --profile <name> add dsh-fin-statement
```

## 配置說明

本外掛採用零配置設計，無 Schemastery `Config` 設定項（`cordis.patch.yml` 中 `config: {}`），亦無環境變數或本地儲存目錄。完整檢查代碼與參數詳見 [docs/configuration.md](docs/configuration.md)。

## 安全與隱私邊界

- **純離線、零外聯、零模型呼叫**：工具呼叫零落盤；CLI 僅於顯式指定 `--out` / `--evidence-out` 時寫檔且拒絕覆蓋輸入檔案。
- **僅算術勾稽，非審計或稅務結論**：不產生財報數字、不做準則解釋，不替代審計意見或稅務鑑證。
- **範圍與會話提示**：SHA-256 清單僅證明位元組一致性而非數位簽章；請勿在會話輸入中放入非必要敏感資料。

## 文件與授權

- 簡體中文市場說明：[docs/MARKET-zh.md](docs/MARKET-zh.md)
- English Market Brief: [docs/MARKET-en.md](docs/MARKET-en.md)
- 截圖分鏡與擷取規劃：[docs/SCREENSHOT-STORYBOARD.md](docs/SCREENSHOT-STORYBOARD.md)
- 詳細設定與家族生態：[docs/configuration.md](docs/configuration.md) · [docs/family.md](docs/family.md)
- 授權條款：Apache-2.0，見 [LICENSE](LICENSE)
