# Architecture

## Domain ownership

```
src/
  routes/        # Routing and loading
  home/          # Certificate dashboard
  practice/      # Practice shell, session composition, navigation and question UI
    question/    # Header, stem, choices, feedback, explanation and protected surfaces
  learn/         # Learning workflow, controls and question panel
  exam/          # Exam setup, run, navigation, result, review and scoring
  memory/        # Retention model, statistics and individual charts
  catalog/       # Certificate data, question formatting, readers and worker protocols
  backup/        # Backup panel, transfer controller, form and portable data format
  core/          # Storage, i18n, runtime utilities and session operations
  ui/            # Generic app UI and reusable shadcn/Base UI primitives
    components/  # Design-system primitives
```

Routes and the practice shell compose features. Learn and exam own their workflow state; shared practice components render the question, controls and navigation. Catalog owns pure question formatting used by both the worker and the UI. Memory owns forecasts and individual visualization components; backup owns its stateful transfer controller and its presentation. Do not put business components into generic UI or make new compatibility barrels.

The practice shell is an orchestration boundary that can import learn/exam pages; their leaf components can import shared practice UI, but must not import the shell or session factory. Core runtime services must not import features. Catalog must not import UI/workflow modules. Design-system primitives may only depend on generic UI, the shared i18n service for localized accessible labels, and external libraries.

## Native imports and tooling

Use package.json native imports mapping `#/*` to `./src/*` with explicit .ts or .tsx extensions for cross-domain source imports. Relative imports are suitable for colocated code, worker URLs and non-source build inputs. No separate Vite aliases or TypeScript paths. Architecture tests resolve native subpaths and check domain ownership, design-system boundaries and the acyclic pure-domain module graph.

Run `npm run typecheck` with native TypeScript 7.0.2. The AST architecture test uses the isolated TypeScript 6 compiler API because TS7.0 has no stable programmatic API. Remove that compatibility dependency when an alternative is available.

## React 19

Use context provider shorthand and use(Context) where appropriate, and useEffectEvent for non-reactive effect callbacks. Keep external store snapshots stable and all effects cancellable. Do not introduce optimistic grading, retain decrypted content in Activity, or use new APIs without a concrete benefit.

Keep the generated private engine paths intact. Preserve worker-only protected rendering, session persistence, focus, scroll, responsive behavior and language semantics. Follow the protected rendering release gate and the [code review skill](../.agents/skills/code-review/SKILL.md).
