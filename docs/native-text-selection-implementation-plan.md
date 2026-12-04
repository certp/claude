# Protected selection: native parity implementation plan

This is a proposed implementation and verification plan, not evidence that any new behavior works. Preserve the coverage statuses in [the checklist](native-text-selection-parity.md) until implementation and tests establish the result.

## Non-negotiable constraints

- No hidden plaintext text layer, protected DOM text, selection-time plaintext cache, full question view returned to the UI, persistent decrypted content or weakening of reveal authorization.
- No artificial delay, rollback or duplicate answer activation for a normal click, tap or keyboard action; no selection mode switch.
- Use existing shadcn Buttons and shared primitives. Inspect the local registry before adding the official context-menu primitive if needed.
- Never take screenshots/traces of the real question bank. Use the verified synthetic workspace for native-reference comparisons. Preserve private smoke and deployment gates.

## Architecture: one question-scoped selection model

Move range, caret, marks, gesture ownership and toolbar state out of SurfaceSelection into a controller owned by QuestionFrame. Scope it to the current question identity. SurfaceSelection (in src/features/practice/question/) becomes a Canvas adapter/paint layer, not an independent engine.

Logical positions are {surfaceId, offset, affinity}; the controller stores directional anchor/focus separately from normalized start/end. A stable registry is ordered by actual reading DOM order and contains Canvas surfaces, public HTML text nodes such as choice labels and approved text-only blocks, and semantic separators. Do not register buttons, selects, actionable links, badges or other excluded UI. Identity includes certificate, question ID, section, stable choice key, locale and content revision. In bilingual display both renditions have independent IDs. Never merge across questions or reveal boundaries.

Each adapter exposes length, grapheme/word/paragraph boundary lookup, point-to-position, position-to-rects, range-to-rects, focus and explicit copy-range operations. Canvas reads numeric geometry from the existing worker; extend the metadata with paragraph/line/bidi boundary information only when required. HTML uses Range and text-node offsets. Canvas paints its existing local overlays; HTML paints CSS Custom Highlight ranges when supported, otherwise pointer-events-none rects. Do not paint over the entire answer card, its padding or controls. Cross-surface hit testing uses client coordinates and the registry rather than the pointer-capture event target. Use getBoundingClientRect and layout/visual viewport invalidation without changing logical offsets on scroll/reflow.

Normalize a selected interval into ordered per-adapter slices. Copy only those slices after explicit activation. Use a single-question validated worker request or the existing per-surface range requests with a shared abort signal, bounded concurrency, consistent section/locale/order and output separators. HTML labels are read from their allowlisted public text nodes. Reject the entire copy if a selected source becomes stale, unrevealed or unmounted. Never write intermediate plaintext to DOM, state, logs or storage. Preserve promise-backed ClipboardItem and the existing clipboard fallback; do not assume native copy events grant async clipboard permission in every browser.

## P0 implementation status

The initial native differential harness is in tests/e2e/native-selection-reference.ts. It uses an independent DOM parser and real browser double-click on a synthetic text fixture, records the native text and offsets, and compares native text against the protected clipboard result. This covers the first word only; rich multi-node layout, direction/offset comparisons, touch and full cross-surface comparisons remain later milestones. The wheel test compares copied text before and after scrolling as well as visible selection and marks. See the checklist for recorded baseline evidence and current implementation verification. Pending rows are not promoted until their changed behavior passes CI.

## Delivery milestones

| Phase | Implementation | Expected checklist improvement (not yet verified) |
| --- | --- | --- |
| P0 | Stabilize existing PR, scroll and immediate answer activation. Establish synthetic native reference fixtures and test harness. | Existing covered/partial items verified; no inflated coverage. |
| P1 | Shared range registry, Canvas and HTML adapters, cross-surface mouse drag, copy, marks, reveal checks, reflow and stable selection. | Cross-canvas/HTML and labels move to partial, then covered; reading order and layout parity improve. |
| P2 | Caret, direction/affinity, Shift+click, keyboard extension, repeated-click selection, word-wise drag, per-platform key map and question-scoped select-all. | Most desktop and keyboard limitations can become partial or covered. |
| P3 | Gesture state machine, viewport edge scrolling, handle reversal, multi-touch cancellation, touch/pen input and focus restoration. | Auto-scroll and most touch/pen gaps become partial or covered after device verification. |
| P4 | Context actions, copy events, semantic clipboard projection, multilingual shaping and accessibility feedback. | Context menu, copy interoperability, Unicode/bidi and accessibility UX can improve, with explicit security/platform limitations. |

### P1: range and geometry

- Extract a pure range kernel: compare positions, normalize directional ranges, split into slices, union/subtract marks and reconcile same-content reflow. Test gaps, reversed endpoints, mixed locale order, labels and unavailable solutions.
- Register only mounted and ready surfaces. Keep the same logical range during same-content layout changes; discard active ranges on content identity change, and clear invalid marks rather than accidentally displaying them on another question.
- Compute document order from DOM registration order, not choice letters, canonical source order or screen coordinates. Preserve shuffled option keys and native reading order.
- On the HTML adapter use DOM Range for individual registered text nodes. CSS Custom Highlight is for actual text ranges, not Canvas pixels; fallback overlay is scoped to those rects. Use a single toolbar owned by the range, hide offscreen without discarding range.
- Keep whole-question selection bounded to mounted/revealed text. No bank-wide select-all or background prefetch.

### P2: desktop and keyboard

- Use browser mouse event detail/mousedown for click granularity. A logical caret on single click remains planned; the second click chooses the worker word, third and subsequent rapid clicks now select the logical source paragraph using numeric worker offsets, independent of wrapping. Platform-specific native visual-line behavior and repeated-click drag remain future parity work.
- Store the original unit interval when beginning a word/paragraph drag. Extend to the far boundary of the target unit; when crossing the anchor reverse direction without losing the original unit.
- Shift+click extends from the existing logical caret/anchor. Shift+arrow extends by grapheme, vertical arrows preserve preferred x, Home/End map to visual line boundaries, platform word/paragraph modifiers use word/paragraph metadata, PageUp/PageDown target a viewport-relative row. Route only when protected selection owns focus; leave ordinary answer keyboard shortcuts and native form controls alone.
- Ctrl/Cmd+A in the selection context selects the current mounted question's allowed content; a second or outside invocation can retain ordinary browser behavior if documented and tested. This is question-scoped, not full-page native parity.
- Preserve existing immediate first answer click. There is no way to predict whether another click will arrive without deferral or rollback. Double-click on enabled answer text therefore cannot guarantee no answer activation. Keep this row partial at best by covering stem, locked answers and revealed explanations; do not hide the conflict.

### P3: touch, scrolling and pen

- State machine: idle, pending tap, selecting, adjusting handle, scrolling/cancelled. A pointerdown is not selection dismissal. Only completed activation or a new confirmed selection clears the previous range. Gate answer click suppression by pointer sequence, not a stale global flag.
- Pointer capture only as needed for a recognized selection/drag. Handle pointercancel, lost capture, blur, competing pointers, unmount and identity change. Do not clear the last valid range on pan/zoom cancellation. Preserve browser pan and pinch before selection; changing touch-action after a gesture starts cannot retroactively change browser arbitration.
- Allow handle crossing with directional endpoints, retain the stationary endpoint, move semantic handle ownership, avoid overlapping hit targets and test narrow words. Touch long press and post-long-press dragging should be verified independently on iOS/Android; if native pan wins, keep handle-based extension as fallback.
- Edge scrolling: while an active captured selection is being extended, run a requestAnimationFrame loop near the scroll container's visible edges. Velocity increases with edge penetration, bounded by scroll range. Re-hit-test at the last pointer position after each scroll; stop on release/cancel/blur/unmount or scroll boundary. No autoscroll for passive selection or normal swipe. Include nested scroll containers where present.
- Pen uses pointerType and primary button; test pressure-independent drag, cancellation, hybrid mouse/touch transitions. Double/triple tap is a platform-sensitive extension, not a replacement for ordinary tap or pinch.
- Custom handles, toolbar, and an optional bitmap magnifier can approximate native affordances; a magnifier may use visible canvas pixels only. Native OS magnifier, haptic behavior and system callouts remain unavailable as true native text services.

### P4: interoperability and accessibility

- Right-click on an active range preserves it; expose a shadcn context menu with Copy, Mark/Unmark and Clear, positioned at the pointer. Long press uses the existing toolbar. Use meaningful accessible names, focus restoration and live status with selected character count, never hidden question text. Dictionary/search would transfer selected content to another service and needs explicit user action and a separate privacy decision.
- Prototype a document copy handler scoped to the active custom range and real browser user actions. A ClipboardEvent's synchronous dataTransfer cannot wait for a worker; initiate promise-backed clipboard write in the event if supported, cancel the default only when the custom copy path is handled, and surface failure with the existing Copy button. No selected-text prefetch just to support browser menus. Native menu Copy may be disabled when no browser text selection exists; fallback is custom menu/shortcut.
- Native drag-out text requires synchronously writing dragstart data. With on-demand async worker copy, keep native drag-out a limitation rather than pre-cache plaintext. Copy/paste to another application is the supported fallback.
- Optional explicit formatted clipboard export can generate sanitized text/html from selected runs in the worker, with plain text and no scripts, links to secrets, raw bank HTML or unrevealed content; requires separate review. Read-only cut/paste stays out of scope.
- Use language-specific Intl.Segmenter over the complete source, not separate styled runs; maintain source-to-render mapping for collapsed whitespace, combining sequences, emoji ZWJ and generated structural separators. Add fixtures for Vietnamese, Japanese, code, lists/tables, mixed direction and ligatures. A worker shaping backend (e.g. a reviewed Unicode bidi/line-breaking and shaping library) is a later experiment for accurate visual-to-logical clusters. Do not claim native font shaping equivalence just because text offsets are correct. Render disjoint rects for mixed-direction selections.
- Optionally store persistent annotation offsets keyed by stable question/content revision and locale, only after separate product approval; no text persistence. Native active selection need not survive navigation to another document, so this is an annotation enhancement rather than a native requirement.
- Screen-reader parity for protected text requires exposing readable content to accessibility APIs, which also exposes a text representation. Keep this a security/accessibility tradeoff for explicit review. Accessible controls and focus, range counts and status are improvements, not equivalent screen-reader content. A synthetic-only masked DOM prototype could test OS handles and native gestures, but production placeholder text would expose meaningless selection/search/accessibility results and risk copying dummy characters. Do not adopt it as an invisible plaintext or fake-text workaround.

## Native-reference differential tests

Build a test-only native HTML fixture from the verified synthetic bank, using equivalent content, fonts, width, language and semantic blocks. Run the same real browser interactions on HTML and protected content. Record native Selection anchor/focus, selected string and geometry, then compare against the protected selection's numeric endpoints and copied output. Keep expected native differences per engine/platform in explicit fixtures, not arbitrary global thresholds. Coordinates may differ because Canvas wrapping/shaping differs: align on logical target graphemes/words and compare rectangles with a justified tolerance only where layout should match.

Required coverage includes forward/reverse drag, repeated clicks and word/paragraph extension, Shift+click, keyboard modifiers, select-all, context actions, wheel/trackpad/scrollbar, offscreen/return, handle crossing, edge auto-scroll, cancellation, zoom, bidi/Unicode and mixed DOM/Canvas ranges. Test exact text against synthetic fixtures and unchanged answer state, including immediate navigation/check and double-click on active choices. Run randomized pure-kernel tests for ordering/slicing/reversal/reflow and invalid reveal boundaries. Preserve all current E2E assertions. Do not skip failing browsers, add retries to hide defects or compare the custom engine only against itself.

Run Chromium, Firefox and WebKit automated tests; use CDP for native Chromium touch sequences and cross-engine touch taps. Manual device matrix must include actual iOS Safari, Android Chrome, desktop trackpad/mouse and hybrid pen/touch. Record current commit, run links and device/browser versions in the checklist. Mark Partial only once a real fallback/implementation exists and its missing cases are explicit; mark Covered only with current regression evidence. Never relabel an unimplemented behavior to inflate the score.

## Platform references

- [Selection API](https://developer.mozilla.org/en-US/docs/Web/API/Selection_API) and [Selection.modify](https://developer.mozilla.org/en-US/docs/Web/API/Selection/modify): native ranges and platform-dependent granularities.
- [CSS Custom Highlight API](https://developer.mozilla.org/en-US/docs/Web/API/CSS_Custom_Highlight_API): text Range highlighting for the HTML adapter.
- [Pointer events](https://developer.mozilla.org/en-US/docs/Web/API/Pointer_events) and [touch-action](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/touch-action): cancellation, capture and browser gesture arbitration.
- [Clipboard API](https://developer.mozilla.org/en-US/docs/Web/API/Clipboard_API), [copy event](https://developer.mozilla.org/en-US/docs/Web/API/Element/copy_event), [WebKit async clipboard](https://webkit.org/blog/10855/async-clipboard-api/): user activation and async clipboard constraints.
- [Drag data store](https://developer.mozilla.org/en-US/docs/Web/API/HTML_Drag_and_Drop_API/Drag_data_store): synchronous dragstart writes.
- [Canvas fallback content](https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API/Tutorial/Basic_usage): accessible text requires an exposed representation.
