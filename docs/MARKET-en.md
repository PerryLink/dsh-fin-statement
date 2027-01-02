# dsh-fin-statement Market Brief (English)

## One-Line Positioning

A zero-dependency, pure-JS deterministic three-statement arithmetic tie-out and workpaper plugin for DSH 0.4.x featuring 15 checks, Markdown workpapers, and CLI SHA-256 evidence manifests.

## Problems Solved

- **Error-Prone Manual Tie-Outs**: Runs 15 deterministic arithmetic checks across balance sheet (5), income statement (3), cash flow (3), multi-period cash continuity (`CF_LINK`), and optional retained-earnings rollforward (3) in a single call.
- **Floating-Point False Positives**: Applies closed-interval tolerance plus `64 × Number.EPSILON × max(1, |expected|, |actual|)` rounding absorption, supporting exact `tolerance = 0` decimal comparisons.
- **Reproducible Workpapers & Evidence**: Generates structured Markdown workpapers by default and lets the standalone CLI emit byte-reproducible `dsh-fin-statement/evidence/v1` SHA-256 manifests via `--out` and `--evidence-out`.

## Key Entry Points

- **DSH Tool**: `fin_statement_check` (stateless, zero disk writes; returns `ok`, `clean`, `findings`, `summary`, and optional `markdown`).
- **Standalone CLI**: `dsh-fin-statement` (`validate` / `check` commands; exit `0` clean / `2` findings / `1` invalid input).
- **Library API**: `lib/statement.mjs` and `lib/evidence.mjs` for direct Node.js CI/pipeline integration.

## Security & Scope Boundaries

- **100% Offline, Zero Network, Zero Model Calls**: Tool execution writes nothing to disk; CLI writes only when explicit output paths are given and refuses to overwrite inputs.
- **Arithmetic Only**: Does not fabricate numbers, interpret accounting standards, or constitute an audit or tax opinion.
