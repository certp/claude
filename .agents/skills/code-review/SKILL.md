---
name: code-review
description: Review Claude Cert Practice changes for correctness, domain architecture, React 19, native TypeScript 7, UI and security.
---

Read AGENTS.md, docs/architecture.md and DESIGN.md for UI. Inspect the diff and relevant callers, tests, build configuration and private-engine boundaries. Report concrete findings ordered by severity with file, line, evidence, impact and corrective change.

Prefer established linter rules before creating custom enforcement. Convert mechanical findings into CI gates and use custom checks only for repository-specific invariants or verified tooling gaps.

## Checklist

- [ ] Correctness: learning, exam setup/run/result/review, scoring, memory, backup, locale switching, loading, errors, retry and stale responses.
- [ ] Architecture: only app, features, shared and catalog at the source root; new domains go under features, not directly under src; thin routes, clear domain ownership, pure shared primitives, purposeful component composition, no cycles, duplicated logic or speculative abstractions.
- [ ] Imports: new cross-folder imports use native logical #/ with explicit TS extensions; no legacy aliases or duplicate path mappings; preserve worker URL resolution.
- [ ] TypeScript: strict native TS7 typecheck; no unjustified any, assertions, ignore or suppression. Legacy compiler API confined to AST tests.
- [ ] React 19: pure rendering, stable identity and keys, no mirrored derived state, correct effect dependencies, cleanup and cancellation. Use context shorthand and useEffectEvent only where appropriate. Prefer functional domain transitions and hook composition; keep generic session update private to the owner hook and pass named actions to presentation; no redundant class wrappers, mirrored external-store state or arbitrary patches. Keep reducers deterministic and side effects in event/application boundaries.
- [ ] UX: shadcn composition, DESIGN.md spacing, translated labels, accessibility, focus and responsive layout. Answer checking, locale changes and review navigation must not flicker or jump.
- [ ] Protection: no plaintext protected questions in DOM, logs, persistence or public artifacts; keep worker transport, private submodule and release gate intact.
- [ ] Tests: Vitest for business rules, Playwright for critical workflows, rendering and regression. Run npm ci, npm run check, npm run typecheck, npm test, npm run build and relevant browser tests using verified synthetic fixtures or the restricted native private-check lane. Preserve Rust CI tooling and WASM parser verification.
- [ ] Release: follow changelog/README.md, preserve VERSION for non-release PRs, explain semver, verify lockfile, no generated private inputs committed, all required checks green.

## Report

P0 security/data loss; P1 blocking correctness; P2 important UX or maintainability; P3 minor. State findings, evidence and fix, commands run and outcomes, limitations, and APPROVE or REQUEST_CHANGES. Unresolved P0/P1 and failed required checks block merge. Never claim unexecuted tests passed.
