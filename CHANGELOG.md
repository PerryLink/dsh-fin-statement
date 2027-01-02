# Changelog

## [Unreleased]

## 0.2.8 - 2027-01-02

- Docs: standardize the 11-language READMEs, market docs, and documentation gate.
- Release: patch version bump.

## 0.2.7 - 2026-12-28

- Compatibility: fix DSH `0.4.0-rc.1` typecheck/CI gates and republish.

## 0.2.6 - 2026-12-27

- Compatibility: support DeepSeek Harness `0.4.0-rc.1` and Node `>=24.9.0 <25 || >=26.13.1`.

## 0.2.5 — 2026-12-24

- Compatibility: align with DeepSeek Harness 0.4.0-alpha.1 (`dsh-v0.4.0-alpha.1`); refresh devDependencies/toolchain pins, append-only peer/engines clauses, and the five-language README verification stamps.

## 0.2.4 — 2026-12-23

- Maintenance release: sync the latest repository state, metadata and documentation.

## 0.2.3 — 2026-12-21

- Maintenance release: sync the latest repository state, metadata and documentation.

## 0.2.2 — 2026-12-18

- Compatibility: declare DeepSeek Harness `0.3.0-rc.4` support in `engines.dsh` (append `>=0.3.0-0 <0.4.0-0`; existing clause kept), add the README verification stamp (`dsh-v0.3.0-rc.4` / 2026-12-18), and refresh the verification notes for the rc.4 semver / JSON-Schema / Cordis 4.2.1 probes. Tool behavior, CLI and evidence format are unchanged; rerun `node --test` 62/62 on 2026-12-18.
- 2026-12-19: first npm publication of `dsh-fin-statement@0.2.2` (manual npm token, **no provenance**); add `README-en.md`, an explicit security/permissions/telemetry section, npm/tarball install notes and temporary-profile smoke evidence; ship `CHANGELOG.md` in the npm package. Runtime, CLI and evidence format are unchanged.

## 0.2.1 — 2026-12-18

- Add a deterministic SHA-256 evidence manifest: `check --out <workpaper> --evidence-out <manifest> [--at <ISO-8601>]`; new `lib/evidence.mjs` exports (`buildEvidenceManifest`, `renderEvidenceJson`, `sha256Hex`, `normalizeTimestamp`, constants) and package export.
- The manifest binds the exact input bytes and written workpaper bytes, tool version, timestamp, result summary and an explicit scope boundary; it is not an audit opinion, attestation, trusted timestamp or signature.
- Refuse `--out`/`--evidence-out` paths that overwrite the input or each other; refuse evidence options without their prerequisites; write nothing for invalid input.
- Add library and CLI evidence tests; update README verification counts and package contents; bump version to 0.2.1.

## 0.2.0 — 2026-12-16

- Add standalone CLI (`bin/dsh-fin-statement.mjs`): `validate` and `check` with JSON/Markdown output, tolerance and `--out`.
- Add CLI tests for clean input, findings exit code and Markdown rendering.
- Verify temporary-profile install/uninstall; real GUI invocation remains unverified.
- Bump version to 0.2.0.

## 0.1.0 — 2026-12-14

- Initial deterministic three-statement reconciliation plugin and Markdown workpaper.
