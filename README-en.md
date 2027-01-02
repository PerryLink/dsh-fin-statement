<div align="center">

# dsh-fin-statement

**Deterministic Three-Statement Arithmetic Tie-Out & Workpaper Plugin for DSH 0.4.x**

DSH 0.4.x · v0.2.7 · Pure JS · Zero-Config

[简体中文](README.md) · **English** · [繁體中文](README-zh-TW.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

</div>

`dsh-fin-statement` (Cordis ID: `perrylink-fin-statement`) is a pure-JS, zero-dependency deterministic financial statement tie-out plugin. It registers the `fin_statement_check` tool alongside a standalone offline CLI (`dsh-fin-statement`) and library API (`lib/statement.mjs`, `lib/evidence.mjs`), executing 15 arithmetic checks across balance sheet, income statement, and cash flow with Markdown workpapers and CLI SHA-256 evidence manifests.

## Core Capabilities

- **15 Deterministic Checks**: Covers balance sheet (5, including `BS_CASH_EXCEEDS_CURRENT` warning), income statement (3), cash flow (3), multi-period cash continuity (`CF_LINK`), and optional final-period retained-earnings rollforward (`equityRollforward`, 3); unknown fields are ignored.
- **Float-Safe Tolerance**: Uses closed-interval tolerance with `64 × Number.EPSILON × max(1, |expected|, |actual|)` rounding absorption, supporting exact `tolerance = 0` decimal comparisons.
- **Structured Workpapers**: Generates clean Markdown workpapers by default (`format: "markdown"`) with entity metadata, per-period statements, findings, and scope disclaimers, or structured JSON via `format: "json"`.
- **Standalone CLI & SHA-256 Evidence Manifest**: Supports `validate` and `check` subcommands (exit `0` clean / `2` findings / `1` invalid input) and emits byte-reproducible `dsh-fin-statement/evidence/v1` manifests with `--out` + `--evidence-out`.

## Entry Points

| Entry | Name | Description |
| --- | --- | --- |
| DSH Tool | `fin_statement_check` | Accepts `statements`, `tolerance`, and `format`; returns tie-out results and Markdown workpaper (stateless, zero disk writes). |
| Standalone CLI | `dsh-fin-statement` | Provides `validate` / `check` subcommands with optional workpaper and SHA-256 evidence manifest output. |
| Library API | `lib/statement.mjs` / `lib/evidence.mjs` | Exports pure functions `checkStatements`, `validateStatements`, `renderWorkpaper`, and `buildEvidenceManifest`. |

## Installation

Requirements: DSH `>=0.3.0-rc.4 <0.4.0-0 || >=0.4.0-alpha.1 <0.5.0-0`, Node.js `^24.22.3 || >=26.13.1` (pure ESM, zero runtime dependencies).

```bash
dsh plugin --profile <name> add dsh-fin-statement
```

## Configuration

This plugin is zero-config with no Schemastery `Config` keys (`config: {}` in `cordis.patch.yml`), environment variables, or local storage directories. See [docs/configuration.md](docs/configuration.md) for all 15 check codes, input schema, and CLI flags.

## Security & Privacy

- **100% Offline, Zero Network, Zero Model Calls**: Imports no network, child-process, or filesystem modules in the core tool (only `node:crypto` in `lib/evidence.mjs` for SHA-256); tool calls write nothing to disk, and the CLI writes only to explicit `--out` / `--evidence-out` targets without overwriting inputs.
- **Arithmetic Only — Not Audit or Tax Advice**: Does not fabricate numbers, convert currencies, interpret IFRS/CAS standards, verify input authenticity, or substitute for an audit or tax opinion.
- **Scope & Session Notice**: `tolerance` is global, and SHA-256 manifests prove byte integrity rather than digital signatures; avoid placing unnecessary sensitive details in DSH session inputs.

## Documentation & License

- Chinese Market Brief: [docs/MARKET-zh.md](docs/MARKET-zh.md)
- English Market Brief: [docs/MARKET-en.md](docs/MARKET-en.md)
- Screenshot Storyboard: [docs/SCREENSHOT-STORYBOARD.md](docs/SCREENSHOT-STORYBOARD.md)
- Configuration & Ecosystem: [docs/configuration.md](docs/configuration.md) · [docs/family.md](docs/family.md)
- License: Apache-2.0, see [LICENSE](LICENSE). This is a community plugin and is not affiliated with DeepSeek.
