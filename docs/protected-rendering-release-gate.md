# Phase 4 release gate

Status: BLOCKED until evidence is available. This is a high-risk change to the learning surface.

## Required evidence

- All unit, integration, build security checks and all Chromium/Firefox/WebKit production E2E pass with zero retries.
- Native DOM text parity against all available source sections (both languages), no missing characters except intentional presentation-only whitespace and generated list/table decorations.
- Native rendering shows nonempty pixels at the current measured width, including resize and navigation churn. No stale or blank question after settling.
- Actual devices: iOS Safari, Android Chrome, desktop browsers, 320px layout and browser zoom/font scaling. Verify representative long explanations, lists, tables, code blocks, both languages and multi-answer questions visually. Record device/browser versions and actual evidence.
- Accessible content strategy accepted explicitly; current canvas-only rendering cannot expose readable text to screen readers without exposing plaintext.
- Performance comparison against Phase 3 on low-end mobile: initial question, next question, resize, reveal; report p50/p95, peak memory, regressions. No unsupported performance claims.
- Explicit rollback: revert the PR, rebuild and redeploy the prior renderer; version must be bumped for the rollback and the existing private question submodule/session schemas preserved.
- Security review: no raw bank published; normal production protocol denies raw question-view reads; explicit single-question clipboard requests are the only text projection, and explanation requests require reveal. No question text in DOM or public CI logs/artifacts. Numeric grapheme geometry must contain no text; selective copy only returns the requested section range and requires solution reveal where applicable. Clipboard copying intentionally weakens resistance to runtime automation; copied plaintext is transient in the browser and persists in the user's clipboard. OCR, runtime instrumentation and memory dumping are out of scope; WASM secure zeroization is not present.

A passing automated suite is necessary, not sufficient. No numerical confidence score is claimed without the remaining device, visual, accessibility and performance evidence. Do not merge while any gate is unresolved.

## Scope decisions

WASM and explicit secure zeroization are deferred to a separate Phase 5 PR. They are not a Phase 4 merge gate; the current residual plaintext in worker memory is an accepted limitation. Immer is used only for synchronous immutable session state transitions. Do not place decrypted content, browser resources, bitmap handles or asynchronous/persistence operations in Immer drafts. Preserve the existing backup, journal and session formats.

## Selection interaction verification

- Mouse: click and deselect, double-click a word, triple-click a logical paragraph including wrapped lines, wheel/trackpad scroll with an active range, scrollbar interaction, drag forward/backward, drag off the text bounds, no mouse selection handles, keyboard copy and Escape; no answer mutation from drag or toolbar actions. Double-click on an enabled choice may also activate its ordinary immediate click (documented limitation).
- Touch: short tap, scroll/swipe with and without an active range, long press, handle drag, tap outside, and tap another option. Run cross-engine emulated touch taps and Chromium CDP touch sequences in CI. Emulation is not a substitute for real iOS Safari and Android Chrome testing.
- Confirm locked choices remain selectable but not answerable, selection does not introduce a toggle, and language switching/resize does not leak or mismatch the bitmap.

- Review the [native selection parity checklist](native-text-selection-parity.md) on every selection change; keep limitations explicit and record test evidence before marking a behavior verified. Do not claim complete native parity while any limitation remains.
