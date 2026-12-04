# Native text selection parity checklist

Status: **not 100% native-equivalent**. Protected text is painted to Canvas; the browser has no real text nodes for it. Native HTML text selection is the behavioral reference, not a claim that the browser Selection API can see the protected text. Never add a hidden plaintext DOM layer just to make this checklist pass.

The proposed implementation sequence and test architecture are in [native selection implementation plan](native-text-selection-implementation-plan.md). Target statuses in that plan are not current coverage.

## Status and acceptance rules

- **Covered**: implemented with automated regression coverage; verification requires a passing run on the current head. Do not equate a test's existence with a passing test.
- **Partial**: implementation covers some cases, but the listed gap remains or manual evidence is missing.
- **Limitation**: not supported; explicitly disclose to users/reviewers. Do not silently count it as parity.
- All ordinary answer interactions remain immediate and preserve the existing single/multiple-choice rules. No toggle, no artificial single-click delay, no selection-induced submission, no new plaintext DOM, no weakened reveal checks.

## Mouse and desktop input

| Native behavior | Status | Evidence or limitation |
| --- | --- | --- |
| Click/caret and click outside to clear selection | Partial | Completed click clears active range; no visible insertion caret in read-only Canvas. |
| Forward/backward drag across words and wrapped lines | Covered | Numeric grapheme geometry and mouse E2E. |
| Drag beyond the text bounds | Partial | Pointer capture continues within current surface; no automatic scrolling or crossing into a second surface. |
| Double-click a word | Covered | Worker word boundaries, native double-click and mousedown detail; exact copied-word E2E. |
| Double-click and extend by whole words | Limitation | Word-wise drag after double-click is not implemented. |
| Triple-click paragraph/line; repeated-click granularity | Partial | Three or more rapid mouse clicks select the logical source paragraph, including wrapped lines. Numeric offset unit test and exact-copy E2E; native paragraph/line behavior varies by browser and platform. |
| Shift+click extend selection | Limitation | No shared document anchor. |
| Right-click preserves range; native contextual Copy / search / dictionary | Limitation | Custom toolbar only; native context menu is suppressed on protected surfaces. |
| Wheel, trackpad and scrollbar scroll without clearing selection | Partial | Wheel regression checks offscreen and return; trackpad and scrollbar drag need manual validation. |
| Ordinary answer click, including rapid navigation/check after click | Covered | Existing practice regression suite; no delayed activation. |
| Double-click active answer text without any answer activation | Limitation | Normal answer click events fire immediately; cannot distinguish first click from future double-click without delaying or rolling back the answer. Preserve ordinary click behavior instead. Stem, revealed explanation and locked choices do not activate an answer. |

## Touch, pen and scrolling

| Native behavior | Status | Evidence or limitation |
| --- | --- | --- |
| Short tap selects answer immediately; outside tap clears active range | Partial | Tap/deselect tested cross-engine; outside tap needs explicit verification. |
| Long press selects word | Covered | Chromium CDP touch sequence; real iOS and Android still require verification. |
| Move before long-press threshold scrolls instead of selecting | Covered | Chromium CDP swipe regression. |
| Swipe on an existing selection or elsewhere, retain selected range and marks | Partial | CDP swipe on selected surface and mouse wheel E2E; swipes starting on other surfaces, momentum and real-device testing pending. |
| Adjust both handles; reverse/cross endpoints | Partial | Touch/pen-only handles retained; mouse selection has no handles. End handle exercised in CDP; start, reversal, overlap and word-boundary edge cases need tests. |
| Selection remains when scrolled out of view; toolbar reappears on return | Covered | Mouse wheel offscreen/return E2E and touch swipe regression; browser/device visual evidence pending. |
| Pointer cancellation, interruption and multi-touch | Partial | Cancellation preserves last valid range and stops gesture; multi-touch/pinch, interrupted gestures and long-press drag while scrolling need manual tests. |
| Drag handles to screen edge and auto-scroll | Limitation | No edge auto-scroll engine. |
| Native magnifier, touch selection callout, haptics and system dictionary | Limitation | Browser/OS text UI requires real selectable text nodes; custom controls only. |
| Stylus / pen, barrel button, hybrid input | Partial | Pointer events support ordinary drag; device-specific behavior unverified. |
| Double-tap and triple-tap selection | Limitation | Touch long press is the supported word-selection gesture; double-tap remains browser/device-specific. |

## Range, layout and content

| Native behavior | Status | Evidence or limitation |
| --- | --- | --- |
| Select across stem, A/B/C/D, multiple answers, bilingual text and revealed explanation | Limitation | Selection is per Canvas, not question-level; HTML labels are not part of the range. Requires a shared Canvas/HTML selection controller. |
| Copy in reading order with labels, paragraphs, lists and table boundaries | Partial | Exact source slice inside one Canvas; generated decorations, collapsed whitespace and cross-surface separators are not fully equivalent to native HTML copy. |
| Word and grapheme boundaries, Vietnamese combining marks and Japanese | Partial | Intl.Segmenter and synthetic Unicode tests; language-dependent segmentation, emoji ZWJ, punctuation, mixed scripts and styled-run boundaries require broader fixtures. |
| Bidirectional, RTL, ligatures, grapheme geometry, vertical writing | Limitation | Current layout primarily handles LTR horizontal text; no full browser text shaping or bidi selection parity. |
| Responsive reflow, zoom, font scaling and visual viewport | Partial | Range offsets survive same-content reflow; viewport-aware toolbar; browser zoom, pinch zoom and font scaling need device tests. |
| Scroll preserves saved marks; new selection does not erase existing marks | Covered | Mouse and CDP touch regression for same mounted surface. |
| Navigate to another question or change locale | Limitation | Ranges/marks are discarded when surface identity changes or unmounts; no persistent annotations. |
| Select across arbitrary page DOM, links, controls and text outside the question | Limitation | Intentionally restricted to protected surfaces; interactive UI remains usable. |
| Native select-all and cross-page selection | Limitation | No document-level Range for Canvas text. |

## Keyboard, clipboard and accessibility

| Native behavior | Status | Evidence or limitation |
| --- | --- | --- |
| Ctrl/Cmd+C or toolbar Copy | Covered | Worker returns scoped text and existing clipboard flow; browser permission errors handled. Real iOS clipboard verification pending. |
| Shift+Left/Right, Escape | Partial | Grapheme stepping and clear implemented; focus/navigation behavior needs dedicated cross-engine tests. |
| Shift+Up/Down, Home/End, Ctrl/Option+Shift+Arrow, PageUp/PageDown | Limitation | Full native keyboard range navigation not implemented. |
| Ctrl/Cmd+A, browser menu Edit > Copy, native copy event and drag selected text to another app | Limitation | No real Selection/Range or native copy event integration; custom shortcut and toolbar only. |
| Focus change, keyboard-only selection of every answer, focus restoration | Partial | Existing answer keyboard behavior preserved; selection focus and accessibility audit pending. |
| Screen reader reads text and announces selected range; OS accessibility services | Limitation | Canvas is not native accessible text; protected text accessibility strategy is a separate gate. |
| Clipboard rich text/HTML, cut/paste and editable text | Limitation | Read-only plain text copy by design; editing and HTML clipboard are out of scope. |

## Verification matrix and release gate

- [ ] Current head: Vite+ format/lint, type check, build, synthetic Vitest and private smoke pass.
- [ ] Chromium, Firefox and WebKit synthetic E2E all pass with no retries. Record run URL and commit.
- [ ] Desktop mouse and trackpad: drag, double-click, wheel, scrollbar, reverse selection, click outside, clipboard, rapid answer/navigation.
- [ ] iOS Safari and Android Chrome on real devices: long press, both handles, scroll on/off selection, scroll momentum, pinch zoom, tap outside, clipboard and no accidental answer changes. Record device, OS, browser and viewport.
- [ ] Hybrid device: touch, mouse and pen; switching input types, cancellation and multi-touch.
- [ ] English, Vietnamese, Japanese and bilingual; 320px, tablet, desktop, browser zoom, font scaling, long content, code, lists, and explanations.
- [ ] Accessibility audit: focus order, keyboard selection, assistive technology and clear selection feedback.
- [ ] Review all explicit limitations before merge. Native parity cannot honestly be marked 100% unless every relevant row is implemented and verified; intentional security/UX differences must remain documented.

## Evidence log

- PR #108 completed CI for its original scope; it did not establish native parity.
- PR #123 adds double-click and scroll preservation regressions. P0 integrates the touch/pen-only handles rule from main, adapts imports to the new feature layout, and introduces a synthetic-only native HTML first-word oracle and verifies exact clipboard equality before/after wheel scrolling. Current-head verification is pending; no real-device or performance evidence has been collected for this change.
