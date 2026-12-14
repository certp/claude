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

## Synthetic Markdown preview experiment

In synthetic static builds only, the isolated build compiler in `tests/markdown-poc` parses one authored Markdown file with YAML frontmatter and three locale AST sections and generates text runs plus a beautiful-mermaid PNG. `scripts/markdown-preview.ts` substitutes one validated synthetic record in the compiler and the static verification iterator, preserving the source and aggregate provenance gates. The v8 protected pack carries typed Markdown content objects or legacy HTML strings; the runtime uses the existing text layout and appends the image in the Worker. The optional frame text height constrains the existing selection overlay to the text. The source JSON schema is unchanged, but the compiled pack version and engine pin advance together. The experimental compiled record is an ignored build input, not a public asset. Raw Markdown authoring in the private source repository remains a separate migration from v7 JSON.

Markdown-only requests never initialize the HTML parser. The worker checks PNG size and IHDR dimensions before bitmap decoding, draws the terminal diagram in the shared text canvas before its only pixel readback, preserves text-only selection geometry, and closes the bitmap and releases the canvas even on cancellation/error. No cross-request decoded content or bitmap cache is added. The v8 engine clears mutable decrypted compressed bytes after JSON decoding; GC-managed strings and browser-owned copies are not zeroizable by this code. Synthetic benchmarks compare the former two-pass composition with the actual single-pass path and report timings without timing-based CI gates.

Phase 4c replaces the unreleased PNG payload with bounded SVG and uses a synthetic-only lazy Canvg module. Node normalizes and validates the generator's flowchart subset before encryption. The Worker revalidates the SVG, disables network/images, and paints into an ephemeral DPR-sized offscreen layer, which is composited into the text canvas without intermediate pixel readback. The renderer chunk is separately budgeted and real builds exclude it. The PNG rasterizer is now a benchmark reference only; synthetic preview builds do not launch Chromium. Source migration and production dependency locking are Phase 5 prerequisites.

Phase 5a/5b keeps the compiler and HTML migration audit in the isolated Node tooling package. Markdown AST nodes compile to existing protected text runs; GFM tables are row-based text, not a new DOM layout. Migration candidates must round-trip the supported HTML AST, preserve visible text and stable choice references, and retain the exact original source hash for later baseline review. Unknown markup and attributes block migration rather than being discarded. CI emits aggregate counts through private-check; no corpus is rewritten or published. The v7 source layout remains intact until a separately approved migration.

AI-assisted migration separates authoring from acceptance: the question-markdown-migrator skill authors candidates, and the consumer checks each supplied fragment plus record metadata independently. The old automatic audit remains a readiness diagnostic, not the authority for accepting an AI-authored candidate. The staging JSON envelope is not a production source schema.

The source-record reader now accepts the documented multilingual Markdown v1 file layout and preserves shared metadata and sparse locale maps. Parsed candidates pass the same independent field validator; staging JSON has been retired. A production reader/build adapter and an integrity-provenance transition remain prerequisites for removing the original HTML records.

Phase 5c uses the opt-in QUESTION_MARKDOWN_PILOT flag only for the trusted real-bank verification build. The build iterator validates each staged native document against the corresponding original record, compiles typed runs in memory, and leaves every nonpilot record on HTML. The static verifier uses the same input projection and checks decrypted equality and plaintext leakage. Private smoke exercises the typed records; synthetic preview policy is unchanged. No raw Markdown files are copied into dist.
