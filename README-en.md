# dsh-fin-statement

Deterministic three-statement tie-out and workpaper plugin for DeepSeek Harness. Version **0.2.3** · Apache-2.0 · host-only · pure ESM JavaScript, no build step, zero runtime dependencies.

> **Community plugin — not affiliated with DeepSeek.** DeepSeek and DeepSeek Harness are names of their respective owners.
>
> **Arithmetic only.** This plugin does **not** produce an audit opinion, attestation, tax conclusion or accounting-standard interpretation. It does not write financial statements, call a model or use the network. It does nothing beyond the checks listed below.

- Chinese README: [README.md](README.md)
- npm: [`dsh-fin-statement@0.2.3`](https://www.npmjs.com/package/dsh-fin-statement) — first published 2026-12-19 with a manual npm token (**no provenance / OIDC attestation**)
- GitHub: <https://github.com/PerryLink/dsh-fin-statement>
- Declared/tested compatibility: DeepSeek Harness `0.3.0-rc.4` (2026-12-18); see [Verification](#verification)

## Install

```sh
# npm channel (0.2.3)
dsh plugin --profile web add dsh-fin-statement

# local tarball channel
npm pack
dsh plugin --profile web add ./dsh-fin-statement-0.2.2.tgz
```

`dsh plugin --profile web add` installs the bundle into the profile and enables it. A temporary-profile install/uninstall smoke (2026-12-19) and a `dsh --profile smoke --dump-config` composition check on DSH `0.3.0-rc.4` succeeded. Installation/activation inside a running DSH GUI and real GUI tool invocation remain **unverified**.

The package is a standard DSH bundle: `dsh.manifestVersion: 1`, `dsh.bundle.patch: ./cordis.patch.yml`, one host row `id/name: dsh-fin-statement`, `config: {}` (no settings), no client/UI entry, no services, no storage, no network. `locale/en.json` and `locale/zh.json` provide title/description metadata; `icon.svg` is an original 36×36 icon; `meta.detail` is not provided and the detail view falls back to this README.

## Tool: `fin_statement_check`

| Parameter | Type | Required | Description |
|---|---|---|---|
| `statements` | object | yes | Three-statement input, schema below. Invalid input returns `{ok:false, error}`. |
| `tolerance` | number | no | Non-negative finite tie-out tolerance, default `1`. `\|actual - expected\| ≤ tolerance` passes. `0` tolerates only binary floating-point rounding. |
| `format` | `markdown` \| `json` | no | Default `markdown`: result includes `markdown` and `render` outputs it. `json`: omits `markdown`; `render` outputs pretty JSON. |

`ok: true` only means **the input was valid and the checks ran**; it is not a clean result. `clean: true` (`errors === 0 && warnings === 0`) is the only pass. Invalid input/parameters return `ok: false` with `error` and no findings, and never throw into the host. Unknown fields (including a `cashFlowNotes` field) are ignored and not echoed.

### Input schema

```json
{
  "entity": "optional company name",
  "currency": "optional, e.g. CNY",
  "periods": [{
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
  }],
  "equityRollforward": {
    "beginningRetainedEarnings": 0, "netProfit": 0,
    "dividends": 0, "otherAppropriations": 0, "endingRetainedEarnings": 0
  }
}
```

- `periods` requires at least one period, ordered earliest to latest. All fields of all three statements are required in every period.
- `balanceSheet.assets.current` **includes** `assets.cash`; `cash` must be present under `assets`.
- All numeric fields must be finite numbers and may be negative; magnitude must be ≤ `1e300`.
- `label` must be a non-empty string. `entity`, `currency` and `equityRollforward` may be omitted or `null`. `equityRollforward` is treated as covering the **last** period; the rollforward net profit must match the last period's `netProfit`, and its ending retained earnings must match the last period's `equity.retainedEarnings`. Linking the opening retained earnings to the prior period is **not** checked (out of MVP scope).
- Missing fields, non-numbers, an empty `periods` array or wrong types return `{ok:false, error}` with JSON paths (max 12 listed, remainder summarized).

### Findings (`severity` error unless noted)

`BS_ASSETS_TOTAL`, `BS_CASH_EXCEEDS_CURRENT` (warning, `cash ≤ current`), `BS_LIABILITIES_TOTAL`, `BS_EQUITY_TOTAL`, `BS_BALANCE`, `IS_OPERATING_PROFIT`, `IS_PROFIT_BEFORE_TAX`, `IS_NET_PROFIT`, `CF_NET_INCREASE`, `CF_ENDING_CASH`, `CF_CASH_TIE`, `CF_LINK` (each later period vs previous `endingCash`), `EQ_ROLLFORWARD`, `EQ_ROLLFORWARD_NET_PROFIT`, `EQ_ROLLFORWARD_RETAINED_EARNINGS`.

Each finding carries `code`, `severity`, `message`, `expected`, `actual`, `difference = actual - expected` and `period` (the period `label`). Equations compare with a closed tolerance plus `64 × Number.EPSILON × max(1, |expected|, |actual|)` to absorb binary floating-point noise. The default tolerance `1` applies to every check. The default one-period statement run executes 11 checks; each additional period adds 11 checks, each period after the first adds one `CF_LINK` check, and `equityRollforward` adds three.

## Output

```json
{
  "ok": true,
  "entity": "Example Manufacturing Ltd",
  "currency": "CNY",
  "periodCount": 2,
  "findings": [
    {
      "code": "BS_BALANCE",
      "severity": "error",
      "message": "Balance sheet does not balance: ... expected 1,060, actual 1,110, difference +50 (tolerance 1).",
      "expected": 1060,
      "actual": 1110,
      "difference": 50,
      "period": "2025"
    }
  ],
  "summary": { "errors": 1, "warnings": 0 },
  "clean": false,
  "markdown": "# Three-statement tie-out workpaper\n..."
}
```

`markdown` is present only for `format=markdown`. The workpaper contains a metadata header and conclusion, the disclaimer, one table per period covering every field, the optional retained-earnings rollforward, the findings list and a scope/limitations section. Deterministic: the same input always produces the same findings, counts and Markdown bytes. Tool calls write no files; the Markdown is returned to the caller.

## CLI

`bin/dsh-fin-statement.mjs` is a standalone CLI included in the package:

```sh
node bin/dsh-fin-statement.mjs validate --file statements.json
node bin/dsh-fin-statement.mjs check --file statements.json --format json
node bin/dsh-fin-statement.mjs check --file statements.json --tolerance 0.01 --out workpaper.md
node bin/dsh-fin-statement.mjs check --file statements.json --out workpaper.md --evidence-out evidence.json --at 2026-12-18T00:00:00Z
```

`check` exit codes: `0` valid input and no findings; `2` valid input with findings; `1` invalid input/parameters. `validate` exits `0` for a valid shape and `1` otherwise. `--help` exits `0`.

## Evidence manifest

`check --out <workpaper> --evidence-out <manifest>` writes a deterministic JSON manifest after writing the workpaper. It binds the exact input bytes read and the exact workpaper bytes written with SHA-256; the same input, paths and `--at` value produce the same manifest bytes. `--evidence-out` requires `--out`; `--at` requires `--evidence-out`. Paths that would overwrite the input or each other are refused. The tool itself never writes files or produces a manifest.

```json
{
  "schema": "dsh-fin-statement/evidence/v1",
  "hash_algorithm": "sha256",
  "tool": { "name": "dsh-fin-statement", "version": "0.2.3" },
  "generated_at": "2026-12-18T00:00:00.000Z",
  "inputs": [{ "role": "statements", "path": "statements.json", "bytes": 1234, "sha256": "..." }],
  "outputs": [{ "role": "workpaper", "path": "workpaper.md", "format": "markdown", "bytes": 5678, "sha256": "..." }],
  "result": { "ok": true, "clean": true, "errors": 0, "warnings": 0, "findings": 0, "periods": 1, "tolerance": 1 },
  "boundary": { "...": "explicit scope boundary; not an audit opinion, trusted timestamp or signature" }
}
```

The manifest is **not** a trusted timestamp, digital signature, audit opinion, attestation or tax conclusion. Its timestamp comes from `--at` or the local clock. SHA-256 only binds byte consistency at generation time; it does not verify the truth or provenance of the input.

## Library API

```js
import { checkStatements } from 'dsh-fin-statement/lib/statement.mjs'
import { buildEvidenceManifest, renderEvidenceJson } from 'dsh-fin-statement/lib/evidence.mjs'

const result = checkStatements(statements, { tolerance: 1, format: 'markdown' })
// { ok, entity, currency, periodCount, findings, summary, clean, markdown? }
```

`lib/statement.mjs` exports `checkStatements`, `validateStatements`, `evaluateChecks`, `renderWorkpaper`, `normalizeOptions`, `formatAmount`, `CHECK_CODES`, `DEFAULT_TOLERANCE`, `DISCLAIMER`, `MAX_MAGNITUDE` and `WORKPAPER_TITLE`. `lib/evidence.mjs` exports `buildEvidenceManifest`, `renderEvidenceJson`, `sha256Hex`, `normalizeTimestamp` and the evidence constants. The library never throws for invalid input (`{ok:false, error}` instead), does not read/write files, does not use the network and does not mutate the caller's objects.

## Security, permissions and telemetry

- **Capability surface:** host-only bundle with one model-visible tool. No client/UI entry, no background process, no child process, no config schema (no settings), no storage and no services.
- **Files / network / model:** the plugin code imports no filesystem, HTTP, network or process module and makes no network requests and no model calls. Only `lib/evidence.mjs` imports `node:crypto` for SHA-256. The CLI reads only the `--file` input and writes only the paths given with `--out` / `--evidence-out`.
- **Telemetry:** none. No analytics, crash reporting or usage reporting; nothing is sent to PerryLink or any third party.
- **Permissions:** the plugin requests no host permission service or filesystem/network capability. Whether the tool may be called is decided by the host's tool policy/approval layer. The plugin has no access-control or DLP layer of its own.
- **Data / privacy:** tool arguments and results (including the workpaper) enter the DSH session record and are persisted by the host. Treat entity names, period labels and amounts as session data; do not put unnecessary sensitive information in the input.
- **Not official / not certified:** this is a community plugin, **not** a DeepSeek official plugin, and has not been reviewed, certified or security-audited by DeepSeek. It is not listed in an official marketplace as an official plugin, and no such claim is made.
- **Supply chain:** Apache-2.0, zero runtime dependencies, no build step, no install scripts. The first npm publication (`0.2.3`) was made manually with an npm token and therefore has **no npm provenance**.

## Limits (not done)

- **Not an audit opinion, review conclusion or tax conclusion**; no confirmations, inventory observation, voucher sampling or materiality/fraud assessment.
- **No currency conversion**, no IFRS / Chinese Accounting Standards interpretation, no reclassification, consolidation elimination or disclosure-completeness checks.
- **Only the 15 checks above.** Opening retained earnings vs prior period, cash-flow supplementary notes, footnote data and segment/consolidated data are not checked. Data may be negative; no general reasonableness or sign checks beyond `cash ≤ current`.
- **Input truth is not verified**; all data comes from the caller.
- **One global tolerance** for every check (default `1`, which is loose for large absolute amounts).
- **Text workpaper only** (Chinese Markdown); no Excel/PDF output and no workpaper localization.
- **Single currency per run**; no multi-currency conversion or comparison.
- **Evidence manifest only binds bytes**: no trusted timestamp, no signature, no verification of input provenance, and no integration with any specific audit-log/IR product.
- No MCP, no persistence, no history comparison, no state between calls. Includes a standalone CLI (`bin/dsh-fin-statement.mjs`).

## Verification

Local tests (`npm test` = `node --test tests/*.test.mjs`), 2026-12-18, Node `v24.22.3`:

```text
ℹ tests 62
ℹ pass 62
ℹ fail 0
```

Coverage includes: clean one/multi-period statements with and without `equityRollforward`; negative amounts; each of the 15 codes isolated; tolerance boundaries and floating-point noise; `CF_LINK`; rollforward checks; path-prefixed validation errors and error-count cap; unknown-field handling; Markdown structure/escaping; CLI `check`/`validate`/`--help` and evidence-manifest behavior (hashes, fixed `--at`, refusing overwrites, no output for invalid input); tool schema against the DSH JSON-Schema subset; Cordis registration/disposal; manifest/patch/locale/icon/README coherence.

2026-12-19: npm tarball first published; temporary-profile install/uninstall smoke (`dsh plugin --profile smoke add ./dsh-fin-statement-0.2.2.tgz`, pnpm `+ dsh-fin-statement 0.2.3`) and `dsh --profile smoke --dump-config` composition on DSH `0.3.0-rc.4` succeeded.

**Unverified / not included:**

- Installation, activation and tool invocation inside a **running DSH GUI**; plugin card/detail page, locale/icon rendering and HMR/restart behavior.
- Runtime on Node 22 (tests were run on Node 24.22.3 only); Windows/other platforms.
- Real DSH versions other than `0.3.0-rc.4`; `engines.dsh: >=0.2.1-0 <0.4.0-0 || >=0.3.0-0 <0.4.0-0` is a declared semver range. `engines.node: ^22.19.0 || >=24.0.0`.
- Performance/large-input benchmarks (e.g. hundreds of periods) and fuzzing.
- Real audit-log/IR integration, digital signatures or trusted timestamps.
- 0.3.0 final has not been verified; the plan-time latest was `0.3.0-rc.4`.

## License

Apache-2.0 (see [LICENSE](LICENSE)). Community plugin, not affiliated with DeepSeek.
