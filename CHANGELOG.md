# Changelog

## 0.11.0

- [#130] Allow learners to retry the current incorrect question without losing memory history or other answers, and check incomplete multi-answer selections.
- [#131] Encapsulate learning and exam session updates in composed hooks and named actions, preserve immutable persisted snapshots, and enforce the object-property deletion prohibition in lint.
- [#123] Improve protected text selection with double-click word selection, repeated-click paragraph selection, scroll persistence and a documented native behavior parity checklist.
- [#132] Show protected text selection handles only for touch and pen input while preserving the selection toolbar for mouse and keyboard.
- [#105] Reorganize application domains and adopt native TypeScript 7 and package imports without changing practice behavior.

## 0.10.2

- [#118] Optimize Playwright CI with a shared Chromium/Firefox synthetic job, two native WebKit shards, a consolidated private smoke job, configurable CI workers and privacy-safe performance summaries; reject diagnostic probe timeouts, upgrade Playwright to 1.65.2 with its matching Ubuntu 26.04 container, and update checkout and setup-node to v7 on ubuntu-latest.
- [#128] Sync question bank v7.3.12 with clearer bilingual Associate Foundations explanations.
- [#126] Migrate release policy, synthetic fixtures, question-bank materialization, private diagnostics filtering, static build orchestration, deployment seals and preview lifecycle to Rust 1.100.1; reuse native binaries across CI and retain private-engine adapters and safety regression coverage.
- [#126] Include worker optimization from PR #127: Move rich-text parsing to Rust WebAssembly with explicit live-buffer cleanup; reuse segmenters and exact per-render Canvas metrics. Enable cancellation-aware adaptive surface dispatch (8 to 2), guard missing cancellation acknowledgements, and preserve review scroll position. Retain cross-browser exact pixel/geometry parity and renderer/orchestration benchmarks; retire unsuccessful readback experiments.

## 0.10.1

- [#122] Enforce actual pull request numbers in changelog entries and automate compliant question syncs.
- [#120] Enforce Conventional Commit PR titles and compute the next release version from validated changelog bump types.
- [#121] Sync the question bank to revision 62bc0426fd0321817194530bec895b63eaa25d14.
- [#125] Automate release PR preparation with a manually dispatched workflow, SemVer calculation, changelog aggregation and safe branch refreshes.

## 0.10.0

- Add direct mouse and touch selection, highlighting and selective clipboard copy to protected Canvas questions, choices and explanations without adding a mode switch or changing answer activation.
- Sync the question bank to revision 127fdbf34295a60a1e4aafa6a846278ecd55a8ca.
- Publish stable releases and GitHub Pages deployments only after an explicit version bump.
- Improve responsive practice layouts, certificate themes, shared buttons, snap drawer navigation, reading transitions and preview revision identification.
- Cancel superseded PR verification and preview approval runs, and replace outdated pending GitHub Pages deployments when a newer deployment is queued, without bypassing environment approval or cancelling release publication.
- Add deterministic, idempotent English/Vietnamese/Japanese synthetic question banks for regression testing and PR previews, with varied fictional scenarios, verified provenance, controlled failure diagnostics and focused private smoke checks; production remains real questions only.

## Earlier deployments

Versions before the release workflow migration were deployed directly from main; no historical entries have been reconstructed.
