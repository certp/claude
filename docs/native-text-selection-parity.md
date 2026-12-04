# Native text selection parity checklist

Status: **not 100% native-equivalent**. Protected text is painted to Canvas; the browser has no real text nodes for it. Native HTML text selection is the behavioral reference, not a claim that the browser Selection API can see the protected text. Never add a hidden plaintext DOM layer just to make this checklist pass.

The proposed implementation sequence and test architecture are in [native selection implementation plan](native-text-selection-implementation-plan.md). Target statuses in that plan are not current coverage.

## Status and acceptance rules

- ✅ **Covered**: implemented and demonstrated by a passing regression on the recorded baseline, within the stated scope. Current-head confirmation is tracked separately below; prior passing evidence is not a claim that a new revision has passed.
- 🟡 **Partial**: implemented in some cases, with missing behavior or verification explicitly identified.
- ⏳ **Pending**: implemented or changed since the passing baseline; regression evidence on the new implementation is pending.
- ❌ **Limitation**: not supported or intentionally different from native selection.
- All ordinary answer interactions remain immediate. No selection mode, artificial click delay, hidden plaintext DOM or weakened reveal authorization.

## Coverage summary

| Status | Behaviors |
| --- | ---: |
| ✅ Covered | 16 |
| 🟡 Partial | 21 |
| ⏳ Pending | 4 |
| ❌ Limitation | 19 |
| Total | 60 |

Counts describe individual checklist rows, not a weighted native-parity score. Desktop browser tests and CDP touch emulation do not establish real-device parity.

## Mouse and desktop input

| Native behavior | Status | Evidence or limitation |
| --- | --- | --- |
| Single click clears current selection | 🟡 Partial | Click handler implemented; dedicated outside-click regression missing. |
| Visible logical caret after single click | ❌ Limitation | No logical insertion caret. |
| Forward drag within one Canvas | ✅ Covered | text-selection.spec.ts: stem, enabled choice and locked choice; no answer mutation. |
| Reverse drag and wrapped-line extension | 🟡 Partial | Directional offsets and geometry support it; dedicated browser regression missing. |
| Drag beyond text bounds within one Canvas | 🟡 Partial | Pointer capture; no edge autoscroll or dedicated out-of-bounds test. |
| Double-click selects word | ⏳ Pending | Native first-word oracle passed on baseline; repeated-click handler changed on current revision. |
| Double-click and drag by whole words | ❌ Limitation | No word-wise drag. |
| Triple-click selects logical paragraph | ⏳ Pending | Implemented numeric paragraph range; new unit and browser exact-copy tests await passing CI. |
| Fourth and later rapid clicks retain paragraph | ⏳ Pending | Implemented; new browser exact-copy test awaits passing CI. |
| Paragraph selection includes all wrapped lines | ⏳ Pending | Numeric range independent of width; new unit regression at 32 and 240px awaits passing CI. |
| Platform-specific triple-click visual line behavior | 🟡 Partial | Logical paragraph fallback implemented; native line behavior varies by browser/platform. |
| Shift+click extends range | ❌ Limitation | No shared caret/anchor. |
| Right-click preserves selection and offers native context actions | 🟡 Partial | Existing range not cleared by contextmenu; native menu suppressed, no custom context menu or direct regression. |
| Wheel scrolling preserves selection and copy | ✅ Covered | text-selection-scroll.spec.ts checks same copy before/after wheel scroll. |
| Trackpad scrolling preserves selection | 🟡 Partial | Same scroll path as wheel; physical trackpad unverified. |
| Scrollbar dragging preserves selection | 🟡 Partial | Pointerdown no longer clears; scrollbar drag unverified. |
| Ordinary answer activation, deselection and keyboard | ✅ Covered | text-selection.spec.ts and practice regressions. |
| Repeated click on enabled answer never activates answer | ❌ Limitation | Immediate ordinary click may activate answer; no artificial delay or rollback. |
| Select locked choices without changing answer | ✅ Covered | text-selection.spec.ts verifies drag and copy with disabled choice. |

## Touch, pen and scrolling

| Native behavior | Status | Evidence or limitation |
| --- | --- | --- |
| Short tap selects/deselects answer | ✅ Covered | text-selection-touch.spec.ts across three engines. |
| Outside tap clears selection | 🟡 Partial | Completed click handler; dedicated touch regression missing. |
| Long press selects a word | ✅ Covered | Chromium CDP selects and displays toolbar; real devices pending. |
| Swipe before long-press threshold scrolls | ✅ Covered | Chromium CDP swipe regression. |
| Swipe on selected surface preserves active range | ✅ Covered | Chromium CDP checks active range after swipe. |
| Swipe elsewhere, momentum and pinch retain range | 🟡 Partial | Selection clears on click rather than pointerdown; dedicated tests and devices pending. |
| Touch handles appear; mouse/keyboard handles stay hidden | ✅ Covered | Desktop and Chromium CDP hybrid regressions. |
| Pen handles appear | 🟡 Partial | pointerType pen implemented; physical pen unverified. |
| Adjust end handle | ✅ Covered | Chromium CDP handle drag interaction; exact new offsets not compared. |
| Adjust start handle, reverse/cross endpoints | 🟡 Partial | Both handle handlers exist; reversal and overlap not verified. |
| Wheel offscreen hides toolbar; return restores it | ✅ Covered | text-selection-scroll.spec.ts checks visibility and preserved range. |
| Pointer cancellation preserves last valid range | 🟡 Partial | Cancellation finishes gesture; CDP swipe coverage; direct cancellation/interruptions pending. |
| Edge autoscroll during selection | ❌ Limitation | No autoscroll engine. |
| Native magnifier, callout, haptics, dictionary | ❌ Limitation | No native selectable text nodes. |
| Pen drag, barrel button and hybrid input | 🟡 Partial | Mouse/touch hybrid tested, pen-specific behavior not verified. |
| Double-tap/triple-tap selection | ❌ Limitation | Touch long press is supported instead. |

## Range, layout and content

| Native behavior | Status | Evidence or limitation |
| --- | --- | --- |
| Cross-canvas selection: stem, choices, explanation, locales | ❌ Limitation | Selection owned by individual Canvas surface. |
| Include HTML choice labels A/B/C/D | ❌ Limitation | No shared Canvas/HTML range. |
| Copy selected range in one Canvas | ✅ Covered | Exact first-word and wheel copy on baseline; grapheme-safe worker slicing tested. |
| Native reading order, whitespace, lists and tables | 🟡 Partial | Source slice works; generated decorations and cross-surface separators differ. |
| Grapheme and combining-mark safety | ✅ Covered | text-selection.test.ts rejects split graphemes and checks collapsed whitespace at two widths. |
| Full multilingual word boundaries and Unicode shaping | 🟡 Partial | Intl.Segmenter; broader Japanese, emoji ZWJ, styled runs and punctuation evidence pending. |
| Bidi/RTL, ligatures, vertical writing | ❌ Limitation | No full native shaping or bidi selection. |
| Same-content reflow retains logical offsets | 🟡 Partial | Numeric offsets tested across widths; mounted UI reflow regression pending. |
| Zoom, pinch zoom, font scaling, visual viewport | 🟡 Partial | Viewport-aware toolbar; device validation pending. |
| Wheel and touch swipe retain committed marks | ✅ Covered | text-selection-scroll.spec.ts and text-selection-touch.spec.ts. |
| New selection preserves existing marks | ✅ Covered | Hybrid test checks saved marks after new mouse range and Escape. |
| Retain selection/marks across question or locale navigation | ❌ Limitation | Unmount or changed surface identity discards range; persistent annotation is optional enhancement. |
| Select arbitrary page DOM, links and controls | ❌ Limitation | Intentionally scoped to protected surfaces. |
| Native select-all / cross-page range | ❌ Limitation | No question-level or document-level selection. |

## Keyboard, clipboard and accessibility

| Native behavior | Status | Evidence or limitation |
| --- | --- | --- |
| Toolbar Copy (plain text) | ✅ Covered | Exact first-word and before/after-scroll clipboard checks on baseline. |
| Ctrl/Cmd+C | 🟡 Partial | Shortcut implemented; dedicated platform/browser clipboard test pending. |
| Shift+Left/Right grapheme extension | 🟡 Partial | Shift+Right regression; reverse direction, focus and key variants pending. |
| Escape clears selection | 🟡 Partial | Desktop and hybrid baseline regressions passed; Escape after toolbar Copy failed on all engines. Focus restoration fix awaits confirmation. |
| Shift+Up/Down, Home/End, word modifiers, PageUp/PageDown | ❌ Limitation | No full keyboard navigation. |
| Ctrl/Cmd+A | ❌ Limitation | No custom select-all. |
| Browser Edit > Copy and native copy event | ❌ Limitation | No true Selection/Range; async worker copy only. |
| Drag selected text to another application | ❌ Limitation | No synchronous native drag payload. |
| Focus restoration and keyboard-only selection across answers | 🟡 Partial | Copy restores focus to the selected surface before disabling its button; new focus assertion awaits CI. Full keyboard audit pending. |
| Screen reader and OS accessibility services | ❌ Limitation | Canvas does not expose readable native text. |
| Rich HTML clipboard, cut/paste and editable text | ❌ Limitation | Read-only plain text by design. |

## Verification matrix and release gate

- [x] Passing baseline `248faaaf`: Vite+ format/lint, type check, synthetic Vitest, private smoke and preview deployment passed on rerun.
- [ ] Current repeated-click implementation (`adc7642` plus test-style fixes): Vite+ format/lint, type check, build, synthetic Vitest and private smoke pass.
- [x] Passing baseline `248faaaf`: Chromium, Firefox and both WebKit shards passed.
- [ ] Current repeated-click implementation: Chromium, Firefox and WebKit synthetic E2E pass with no retries. Record run URL and commit.
- [ ] Desktop mouse and trackpad: drag, double-click, wheel, scrollbar, reverse selection, click outside, clipboard, rapid answer/navigation.
- [ ] iOS Safari and Android Chrome on real devices: long press, both handles, scroll on/off selection, scroll momentum, pinch zoom, tap outside, clipboard and no accidental answer changes. Record device, OS, browser and viewport.
- [ ] Hybrid device: touch, mouse and pen; switching input types, cancellation and multi-touch.
- [ ] English, Vietnamese, Japanese and bilingual; 320px, tablet, desktop, browser zoom, font scaling, long content, code, lists, and explanations.
- [ ] Accessibility audit: focus order, keyboard selection, assistive technology and clear selection feedback.
- [ ] Review all explicit limitations before merge. Native parity cannot honestly be marked 100% unless every relevant row is implemented and verified; intentional security/UX differences must remain documented.

## Evidence log

- PR #108 completed CI for its original scope; it did not establish native parity.
- Passing baseline: [run 47387821119](https://github.com/certp/claude/actions/runs/47387821119), commit `248faaaf`. Latest attempt passed Verify, all three browser engines, private smoke and Vercel preview. Covered rows above refer to the tested scope of this baseline.
- Repeated-click implementation: [run 47390269728](https://github.com/certp/claude/actions/runs/47390269728), commit `adc7642`. At review time Verify failed on test formatting and a blank-line lint rule; browser jobs were still running. The style fixes accompany this checklist update. Do not promote Pending rows until the new implementation passes.
- [Run 47390847966](https://github.com/certp/claude/actions/runs/47390847966), commit `14de6c74`: Verify, private smoke and Vercel preview passed. Chromium, Firefox and WebKit reached exact paragraph-copy assertion, but failed on Escape after Copy. Fourth-click iteration was not reached; retain Pending for repeated-click E2E. The follow-up restores focus before pending Copy disables its button and asserts focus and range dismissal; verification pending.
- No real-device, full native differential, accessibility or physical performance evidence collected for the new implementation. Keep the manual gates open.
