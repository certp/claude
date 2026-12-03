# Agent instructions

For any UI/UX work, read [DESIGN.md](DESIGN.md) first. Follow its tokens, shared shadcn components and interaction rules. Update DESIGN.md in the same PR when design decisions change. Follow README.md for build, testing and private question-bank handling. Every normal PR must add a unique changelog fragment and leave VERSION unchanged. Only a dedicated release PR may increase VERSION and consume the pending fragments; follow README.md.

Use the isolated synthetic question-bank workspace for routine debugging, test diagnostics, screenshots and traces. Never print real-bank data or private implementation. Verify the generated source, aggregate and build seal before diagnostics. Reproduce smoke tests with E2E_SMOKE=1 in synthetic mode; see README.md for the restricted real-bank verification lane.
