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

The practice shell composes learn/exam pages; their leaf components can use shared practice UI, but must not import the shell or session factory. Shared core runtime services must not import features. Catalog must not import UI/workflow modules. Design-system primitives may only depend on generic UI, the shared i18n service for localized accessible labels, and external libraries.

## Native imports and tooling

Use native package.json subpath imports with explicit .ts or .tsx extensions across domains. Aliases express logical ownership, independent of the physical grouping: `#/exam/*` maps to `./src/features/exam/*`, `#/core/*` maps to `./src/shared/core/*`, `#/ui/*` maps to `./src/shared/ui/*`, and `#/routes/*` maps to `./src/app/routes/*`. Catalog stays at `#/catalog/*`. Use relative imports for colocated modules and worker URLs. Rust CI tooling and the WASM surface parser keep their existing native build and artifact contracts. Do not configure Vite aliases, TypeScript paths, or a duplicate catch-all alias. Architecture tests resolve the package mapping, enforce source root groups and check the acyclic pure-domain module graph.

Run `npm run typecheck` with native TypeScript 7.0.2. The AST architecture test uses the isolated TypeScript 6 compiler API because TS7.0 has no stable programmatic API. Remove that compatibility dependency when an alternative is available.

## React 19

Use context provider shorthand and use(Context) where appropriate, and useEffectEvent for non-reactive effect callbacks. Keep external store snapshots stable and all effects cancellable. Do not introduce optimistic grading, retain decrypted content in Activity, or use new APIs without a concrete benefit.

Keep the generated private engine paths intact. Preserve worker-only protected rendering, session persistence, focus, scroll, responsive behavior and language semantics. Follow the protected rendering release gate and the [code review skill](../.agents/skills/code-review/SKILL.md).

Existing component interaction logic is preserved during the relocation. Decompose large components separately with regression coverage.
