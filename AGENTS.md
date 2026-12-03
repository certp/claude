# Agent instructions

For any UI/UX work, read [DESIGN.md](DESIGN.md) first. Follow its tokens, shared shadcn components and interaction rules. Update DESIGN.md in the same PR when design decisions change. Follow README.md for build, testing and private question-bank handling. Every normal PR must use a Conventional Commit title (use `!` for breaking changes), add a unique `changelog/<patch|minor|major>-<name>.md` fragment matching the title's bump, and leave VERSION unchanged. Use `node scripts/check-version.ts prepare auto` for releases. Only a dedicated release PR may increase VERSION and consume the pending fragments; follow README.md.

Use the isolated synthetic question-bank workspace for routine debugging, test diagnostics, screenshots and traces. Never print real-bank data or private implementation. Verify the generated source, aggregate and build seal before diagnostics. Reproduce smoke tests with E2E_SMOKE=1 in synthetic mode; see README.md for the restricted real-bank verification lane.

## Shadcn-first UI rule

Before implementing a UI element, inspect the existing components in `src/ui/components` and the official shadcn registry configured by `components.json` (Base UI / base-nova). Reuse an existing component first; if missing, add the matching official shadcn component, adapt only theme tokens and required project integration, and compose it in the feature. Do not recreate supported primitives with raw HTML, custom event handlers or direct Base UI imports in feature code. Semantic layout, native links, file inputs and protected canvas rendering remain appropriate exceptions. A custom primitive requires an explicit documented reason in the PR and reviewer approval. Review all changed controls against this rule before requesting merge.

## Responsive utilities

Use named Tailwind breakpoints (`sm`, `md`, `lg`, `xl`, `2xl`, and documented extensions in `styles/app.css`). Do not use arbitrary pixel-based breakpoint variants. Define new breakpoints centrally in rem only when the existing named ranges are insufficient. Preserve CSS/React media query alignment and test immediately below and at layout boundaries.
