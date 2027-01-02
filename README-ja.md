<div align="center">

# dsh-fin-statement

**DSH 0.4.x 向け財務三表決定論的検算・調書作成プラグイン**

DSH 0.4.x · v0.2.8 · Pure JS · 設定不要

[简体中文](README.md) · [English](README-en.md) · [繁體中文](README-zh-TW.md) · **日本語** · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

</div>

`dsh-fin-statement`（Cordis ID：`perrylink-fin-statement`）は、純 JS・依存ゼロの財務三表算術検算プラグインです。ホストツール `fin_statement_check`、独立 CLI（`dsh-fin-statement`）、ライブラリ API（`lib/statement.mjs`、`lib/evidence.mjs`）を提供し、貸借対照表・損益計算書・キャッシュフロー計算書の 15 項目検算、Markdown 調書、SHA-256 証拠マニフェストを生成します。

## 主な機能

- **15 項目の決定論的検算**：貸借対照表（5 項目、`BS_CASH_EXCEEDS_CURRENT` 警告含む）、損益計算書（3 項目）、CF 計算書（3 項目）、期跨ぎ現金連続性（`CF_LINK`）、任意利益剰余金ロールフォワード（3 項目）を検査します。
- **浮動小数点安全な許容誤差**：`64 × Number.EPSILON × max(1, |expected|, |actual|)` の丸め誤差吸収を備え、`tolerance = 0` の厳密比較にも対応します。
- **構造化 Markdown / JSON 調書**：エンティティ情報・各期数値・不一致一覧・前提注記を含む Markdown 調書を標準出力し、`format: "json"` も選択できます。
- **独立 CLI と SHA-256 証拠マニフェスト**：`validate` / `check` サブコマンド（終了コード `0` / `2` / `1`）でバイト再現可能な `dsh-fin-statement/evidence/v1` を出力できます。

## エントリポイント

| 入口 | 名称 | 説明 |
| --- | --- | --- |
| DSH ツール | `fin_statement_check` | `statements`・`tolerance`・`format` を受け取り検算結果と Markdown 調書を返します（書込なし）。 |
| 独立 CLI | `dsh-fin-statement` | `validate` / `check` を提供し、調書と SHA-256 証拠マニフェストを出力します。 |
| ライブラリ API | `lib/statement.mjs` / `lib/evidence.mjs` | `checkStatements`・`validateStatements`・`renderWorkpaper`・`buildEvidenceManifest` を公開します。 |

## インストール

動作要件：DSH `>=0.3.0-rc.4 <0.4.0-0 || >=0.4.0-alpha.1 <0.5.0-0`、Node.js `^24.22.3 || >=26.13.1`（純 ESM、ランタイム依存なし）。

```bash
dsh plugin --profile <name> add dsh-fin-statement
```

## 設定

本プラグインは設定不要（ゼロコンフィグ、`config: {}`）で、環境変数やローカル永続ストレージはありません。全 15 検査コードと入力スキーマは [docs/configuration.md](docs/configuration.md) を参照してください。

## セキュリティとプライバシー

- **完全オフライン・外部通信なし・モデル呼出なし**：ツール実行はディスク書込ゼロ。CLI は明示的な `--out` / `--evidence-out` 指定時のみ書込み、入力の上書きを拒否します。
- **算術検算専用**：会計基準の解釈、監査意見、税務証明の代替にはなりません。
- **範囲とセッション注意**：SHA-256 マニフェストはバイト整合性のみを証明します。不要な機密情報をセッション入力に含めないでください。

## ドキュメントとライセンス

- 中国語マーケット概要：[docs/MARKET-zh.md](docs/MARKET-zh.md)
- 英語マーケット概要：[docs/MARKET-en.md](docs/MARKET-en.md)
- スクリーンショット計画：[docs/SCREENSHOT-STORYBOARD.md](docs/SCREENSHOT-STORYBOARD.md)
- 設定詳細・エコシステム：[docs/configuration.md](docs/configuration.md) · [docs/family.md](docs/family.md)
- ライセンス：Apache-2.0（[LICENSE](LICENSE) 参照）
