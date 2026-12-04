# Agent instructions

For any UI/UX work, read [DESIGN.md](DESIGN.md) first. Follow its tokens, shared shadcn components and interaction rules. Update DESIGN.md in the same PR when design decisions change. Follow README.md for build, testing and private question-bank handling. For normal PRs, follow [changelog/README.md](changelog/README.md), including the actual PR-number prefix, and leave VERSION unchanged. Use `cargo run --manifest-path tools/ci/Cargo.toml --release --locked --offline -- prepare auto` for releases. Only a dedicated release PR may increase VERSION and consume the pending fragments; follow README.md.

Use the isolated synthetic question-bank workspace for routine debugging, test diagnostics, screenshots and traces. Never print real-bank data or private implementation. Verify the generated source, aggregate and build seal before diagnostics. Reproduce smoke tests with E2E_SMOKE=1 in synthetic mode; see README.md for the restricted real-bank verification lane.

Before implementation and review, apply the [code review skill](.agents/skills/code-review/SKILL.md) and read [architecture](docs/architecture.md).

## Linter-first enforcement

Prefer existing, maintained lint rules and dependency-analysis tools over custom scripts. Reuse the installed Vite+/Oxlint toolchain first; add a compatible pinned tool only when it materially improves coverage. Use custom checks only for repository-specific invariants or demonstrated upstream coverage gaps, document the reason and add regression tests. Enforce mechanical review findings in CI rather than relying on agent or human review alone.

Do not remove properties in place from objects (including Immer drafts). Construct the next domain state explicitly using object rest/spread for optional fields and filtered entries for dynamic records. Preserve field absence in persisted data; do not substitute undefined merely to bypass the rule. The JavaScript/TypeScript `delete` operator and direct `Reflect.deleteProperty` access are forbidden. Collection methods such as `Map.delete()` and `Set.delete()` remain allowed for actual collection lifecycle management. The existing lint and public architecture CI gate enforce this rule; do not suppress or work around it.

## Shadcn-first UI rule

Before implementing a UI element, inspect the existing components in `src/shared/ui/components` and the official shadcn registry configured by `components.json` (Base UI / base-nova). Reuse an existing component first; if missing, add the matching official shadcn component, adapt only theme tokens and required project integration, and compose it in the feature. Do not recreate supported primitives with raw HTML, custom event handlers or direct Base UI imports in feature code. Semantic layout, native links, file inputs and protected canvas rendering remain appropriate exceptions. A custom primitive requires an explicit documented reason in the PR and reviewer approval. Review all changed controls against this rule before requesting merge.

## Responsive utilities

Use named Tailwind breakpoints (`sm`, `md`, `lg`, `xl`, `2xl`, and documented extensions in `styles/app.css`). Do not use arbitrary pixel-based breakpoint variants. Define new breakpoints centrally in rem only when the existing named ranges are insufficient. Preserve CSS/React media query alignment and test immediately below and at layout boundaries.

## Domain state transitions

React-first: function components and custom hooks own UI composition and orchestration; domain modules expose named immutable snapshot transitions. Prefer functions or pure reducers over class wrappers and generic patch methods. Keep one authoritative state source; do not mirror an external store into useState/useReducer. Reducers and rendering must be deterministic and free of side effects. Perform storage, worker calls, time-dependent selection and randomness at event/application boundaries, not in render or reducers. Persist plain snapshots, not class instances. Use classes only where identity, lifecycle or resource ownership provides concrete value.

Compose session hooks around the existing store. Do not expose generic update callbacks or SessionAction to presentation components; expose named actions (navigate, selectAnswer, clearAnswer, toggleFlag, etc.). Keep transient view state in the mounted view hook so phase changes reset it naturally.
