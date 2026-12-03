# Architecture

Prefer capability ownership over generic folders. Routes orchestrate, learn and exam own their workflow, memory owns retention and statistics, catalog owns protected data access, and backup owns portability. Shared shadcn primitives remain in UI. Move shared practice and question rendering to a dedicated practice domain, compose large screens from purpose-specific components, and avoid barrel exports that hide cycles.

Native package imports use `#/*` mapped to `./src/*` with explicit .ts or .tsx extensions. Prefer these for cross-folder imports and relative paths for colocated code and worker URLs. Existing @ aliases are transitional; remove after migrating consumers.

Run `npm run typecheck` with native TypeScript 7.0.2. The AST architecture test uses the isolated TypeScript 6 compiler API because TS7.0 has no stable programmatic API. Remove that compatibility dependency when an alternative is available.

Use React 19 context shorthand and use(Context), and useEffectEvent for non-reactive effect callbacks. Keep external store snapshots stable. Do not add optimistic grading, retain decrypted content in Activity, or use new APIs without a concrete benefit.

Keep the generated private engine paths intact. Preserve worker-only protected rendering, session persistence, focus, scroll, responsive behavior and language semantics.

## Remaining refactor

- Extract question header, stem, choices, explanation, feedback and tips.
- Separate practice shell, map and navigation from generic UI.
- Decompose ExamRun, LearnPage, MemoryOverviewCharts and BackupPanel.
- Migrate all callers and remove legacy aliases; extend architecture tests to resolve native aliases and enforce dependency direction.
