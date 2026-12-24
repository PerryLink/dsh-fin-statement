# dsh-fin-statement

[![License](https://img.shields.io/badge/license-Apache%202.0-blue.svg)](LICENSE) [![DSH plugin](https://img.shields.io/badge/dsh--plugin-✅-green)](https://github.com/topics/dsh-plugin)

[中文](README.md)

Deterministic three-statement arithmetic tie-out and workpaper plugin for DeepSeek Harness (DSH). Pure JS with zero runtime dependencies, providing 15 balance sheet, income statement, and cash flow checks, Markdown workpapers, and a standalone CLI with SHA-256 evidence manifests.

## Overview

`dsh-fin-statement` is a host-only pure-JS plugin registering `fin_statement_check`, paired with a standalone offline CLI (`dsh-fin-statement`) and embeddable library APIs (`lib/statement.mjs`, `lib/evidence.mjs`). It performs strictly deterministic arithmetic checks across single- or multi-period statements (plus optional `equityRollforward`), guaranteeing identical findings, counts, and Markdown workpapers for identical inputs. The CLI optionally writes a reproducible SHA-256 evidence manifest binding input and workpaper bytes.

## Quick Start

1. Install the plugin in your DSH profile:

```bash
dsh plugin --profile web add dsh-fin-statement
```

2. Run the standalone CLI to validate input and generate a workpaper plus SHA-256 evidence manifest:

```bash
node bin/dsh-fin-statement.mjs validate --file statements.json
node bin/dsh-fin-statement.mjs check --file statements.json --tolerance 0.01 --out workpaper.md --evidence-out evidence.json
```

3. Or invoke `fin_statement_check` in a DSH session with `statements`, optional `tolerance` (default `1`), and `format` (`"markdown"` or `"json"`).

## Core Capabilities

- **15 Deterministic Three-Statement Checks**: Covers Balance Sheet (5 checks including `BS_CASH_EXCEEDS_CURRENT` warning), Income Statement (3 checks), Cash Flow (3 checks), cross-period cash continuity (`CF_LINK`), and final-period retained-earnings rollforward (3 checks).
- **Float-Safe Tolerance Matching**: Evaluates a closed tolerance interval plus `64 × Number.EPSILON × max(1, |expected|, |actual|)` to absorb IEEE 754 rounding noise even at `tolerance = 0`.
- **Structured Workpaper Generation**: Emits a plain-text Markdown workpaper with entity metadata, per-period tables, finding details, and scope disclaimers, or structured JSON via `format: "json"`.
- **Standalone CLI & SHA-256 Evidence Manifest**: Offers `validate` and `check` commands and generates byte-reproducible `dsh-fin-statement/evidence/v1` manifests with `--out`, `--evidence-out`, and optional `--at`.
- **Zero-Dependency Library API**: Exports `checkStatements`, `validateStatements`, `evaluateChecks`, `renderWorkpaper`, and `buildEvidenceManifest`; never throws uncaught exceptions into the host.

## How It Works

`fin_statement_check` validates input structure and finite numeric bounds (magnitude ≤ `1e300`, negatives allowed, unknown fields ignored), executes 11 per-period checks in fixed order, adds `CF_LINK` between consecutive periods, adds 3 `equityRollforward` checks on the final period when provided, and returns `{ ok, entity, currency, periodCount, findings, summary, clean, markdown? }`. `ok: true` indicates valid input and completed execution; `clean: true` indicates zero errors and zero warnings.

## Commands, Tools & UI

This plugin exposes 1 host tool and 1 standalone CLI, with no custom Web UI:

| Entry | Name | Description |
| --- | --- | --- |
| DSH Tool | `fin_statement_check` | Validates `statements` with optional `tolerance` and `format`; stateless with zero disk writes |
| Standalone CLI | `dsh-fin-statement` | `validate` / `check` commands; exit codes `0` (clean), `2` (findings), `1` (invalid input/args) |

See [docs/configuration.md](docs/configuration.md) for all 15 check codes, input schema rules, CLI options, and library exports.

## Configuration

No Schemastery config keys (`config: {}` in `cordis.patch.yml`), environment variables, or persistent storage directories are required. See [docs/configuration.md](docs/configuration.md) for full tool parameter details.

## Security Boundaries, Permissions & Known Limitations

- **Offline, Zero Network, Zero Model Calls**: Plugin code imports no network, filesystem, or child-process modules (only `node:crypto` in `lib/evidence.mjs`). Tool execution performs zero disk writes; the CLI writes only to explicit `--out` / `--evidence-out` paths and refuses to overwrite inputs or reuse the same path.
- **Arithmetic Tie-Out Only**: Not an audit opinion, review conclusion, or tax attestation; does not perform currency conversion, IFRS/GAAP interpretation, or source verification.
- **Scope Boundaries**: Does not check multi-period beginning retained earnings against prior ending retained earnings, cash-flow footnotes, or disclosures; `tolerance` is global rather than per-account; SHA-256 manifests prove byte binding only, not trusted timestamps or digital signatures.
- **Session Data**: Tool arguments and workpaper outputs are stored in DSH session history; avoid passing unnecessary sensitive fields.

## Compatibility

<!-- automd:compat -->
Node >=24.9.0 <25 | DSH >=0.4.0-alpha.1 <0.5.0-0 | License: Apache-2.0
<!-- /automd:compat -->

<!-- automd:npm-downloads -->
> npm total downloads: **535** (2026-12-19 to 2026-12-21, [official API](https://api.npmjs.org/downloads/point/2026-12-19:2026-12-21/dsh-fin-statement); raw npm count incl. CI/mirrors/bots)
<!-- /automd:npm-downloads -->

Pure ESM, zero runtime dependencies, no build step.

## Extensions & Advanced Usage

- **Embed in Node.js Pipelines**: Import pure functions directly from `dsh-fin-statement/lib/statement.mjs` and `dsh-fin-statement/lib/evidence.mjs` for automated CI or close checks.
- **Month-End Close Stack**: Pair with `dsh-finclose-workbench`, `dsh-finops-suite`, and `dsh-deliverables` for read-only close orchestration and formatted deliverables.

## FAQ

**Does `ok: true` mean the financial statements balanced?**
No. `ok: true` only means the input was valid and checks ran; `clean: true` (`errors === 0 && warnings === 0`) indicates zero findings.

**Why doesn't `0.3 - 0.1 - 0.2` trigger a false positive when `tolerance` is `0`?**
Comparisons add `64 × Number.EPSILON × max(1, |expected|, |actual|)` to absorb binary floating-point rounding artifacts while still catching real decimal discrepancies.

**Does `fin_statement_check` write an evidence manifest to disk?**
No. The DSH tool is stateless and performs no file I/O; use the standalone CLI (`--out` and `--evidence-out`) or `buildEvidenceManifest` to generate manifests.

## Ecosystem & Interoperability

`dsh-fin-statement` is the core three-statement tie-out engine in the PerryLink DSH finance suite, available as the optional 5th component alongside `dsh-finops-suite` and integrated with `dsh-finclose-workbench`, `dsh-fin-sources`, and `dsh-deliverables`. See [docs/family.md](docs/family.md) for the full catalog.

## Development & License

```bash
npm test
# or
node --test tests/*.test.mjs
```

Released under the [Apache-2.0](LICENSE) license. Community plugin, not affiliated with DeepSeek.

<!-- automd:footer -->
