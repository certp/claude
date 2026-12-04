# Architecture

## Source layout

```
src/
  app/                 # Application entry, router, route composition
    routes/
  features/            # Business capabilities and their local UI/state
    home/
    practice/
      question/
    learn/
    exam/
    memory/
    backup/
  shared/              # Reusable runtime and design system
    core/
    ui/
      components/
  catalog/             # Question data, formatting, workers and engine boundary
    private/           # Generated from the private submodule, never committed
```

Only these four groups are allowed at the source root. New features belong in features; generic reusable infrastructure belongs in shared. Application composition lives in app. Catalog is a separate boundary because the generated private codec is materialized at src/catalog/private/codec.ts and the existing engine contract must remain intact. Do not create a top-level folder for every feature.

The practice shell composes learn/exam pages; their leaf components can use shared practice UI, but must not import the shell or session factory. Shared code must not import features or application composition. Shared core must not depend on shared UI. Catalog must not import UI/workflow modules; the existing type-only memory event contract in catalog/types.ts is the sole feature exception. Design-system primitives may only depend on generic UI, the shared i18n service for localized accessible labels, and external libraries.

## Native imports and tooling

Use native package.json subpath imports with explicit .ts or .tsx extensions across domains. Aliases express logical ownership, independent of the physical grouping: `#/exam/*` maps to `./src/features/exam/*`, `#/core/*` maps to `./src/shared/core/*`, `#/ui/*` maps to `./src/shared/ui/*`, and `#/routes/*` maps to `./src/app/routes/*`. Catalog stays at `#/catalog/*`. Use relative imports for colocated modules and worker URLs. Rust CI tooling and the WASM surface parser keep their existing native build and artifact contracts. Do not configure Vite aliases, TypeScript paths, or a duplicate catch-all alias. Run `npm run test:architecture` without the private engine or question bank. The public synthetic-fixtures CI gate runs this policy before browser and private checks. Oxlint is the primary linter for ordinary import cycles, computed imports, CommonJS imports and legacy import aliases. The repository-specific policy only handles resolved ownership, directory registration, generated asset exceptions, transitive catalog isolation and cycle checks involving literal dynamic imports or worker URLs (coverage gaps in the upstream no-cycle rule). Negative fixtures exercise both the actual Oxlint executable and the remaining policy. Register a new feature once in the dependency policy and add its native package alias; the test derives the allowed directory list from that policy. Nonliteral dynamic imports are rejected by Oxlint. The generated codec and exact build asset paths remain explicit exceptions; private engine content is verified in the existing restricted lane. Home may depend on backup, memory and practice controls; backup depends on memory; exam and learn depend on memory and reusable practice controls. Only the practice composition and session factory may depend on exam and learn. Memory does not depend on other features.

Run `npm run typecheck` with native TypeScript 7.0.2. The AST architecture test uses the isolated TypeScript 6 compiler API because TS7.0 has no stable programmatic API. Remove that compatibility dependency when an alternative is available.

## React 19

Application contexts use React 19 provider shorthand and use(Context); preserve provider defaults and missing-provider guards. Use useEffectEvent for non-reactive effect callbacks. Keep external store snapshots stable and all effects cancellable. Do not introduce optimistic grading, retain decrypted content in Activity, or use new APIs without a concrete benefit.

Keep the generated private engine paths intact. Preserve worker-only protected rendering, session persistence, focus, scroll, responsive behavior and language semantics. Follow the protected rendering release gate and the [code review skill](../.agents/skills/code-review/SKILL.md).

Large screens compose extracted question feedback, explanations, question map, learning controls, exam timer and domain scores. Keep session and selection ownership in their existing parents; preserve DOM structure and protected-content behavior during decomposition.

## React-first session state

Learning and exam transition modules expose named functions taking plain session snapshots. Custom hooks orchestrate UI events, worker calls and application services. Deterministic transitions return immutable next snapshots; time-dependent question selection, randomness, storage recovery and journal writes run only at event/application boundaries. These operations are not React reducers. React subscribes to the existing external store via useSyncExternalStore; do not add a second useState/useReducer source for the same session. Use pure reducers when local state has complex transitions, and compose function components instead of introducing class wrappers. Preserve the existing serialized format and legacy fields when resuming older rounds.

The session-owner hook binds named actions to the single store and passes them to view components. The shared question navigation hook owns only navigation UI, refs, protected reading transitions and scrolling; the named question actions resolve the latest snapshot inside the session operation. ExamRun composes useExamRun for view-local state and keyboard interaction, preserving its mount/unmount lifetime across exam phases. Generic update is internal to session hooks and action binding, not a presentation prop.
