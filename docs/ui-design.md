# Claude Cert UI

The application uses locally owned shadcn/ui-style primitives, adapted to the existing React 19, Vite and Tailwind v4 SPA. The Button, Card and Badge follow shadcn New York composition; Progress is an accessible native implementation and confirmation dialogs retain Radix Alert Dialog. No new runtime dependency is needed for this set. The shared Select is a locally owned shadcn-style combobox/listbox with keyboard navigation; native select elements are not used.

- The application uses a single light appearance with shared semantic tokens. OS dark-mode preferences do not change the UI.
- Certificate colors identify tracks and practice controls. Grading colors remain semantic.
- Home dashboard contains independent learning and exam actions; backup stays home-only.
- Existing session, memory, scoring, routing and question-bank logic is unchanged.
- Preserve responsive question navigation, keyboard interactions, and stable E2E selectors.
- Learning settings open in a single centered modal from the toolbar at every viewport; exams show a dedicated session overview at 1536px and above. The dashboard uses horizontal certificate cards and exam setup separates domain selection from configuration. At 901–1199px, prioritize the reading area with a two-column workspace and the same settings dialog. At 900px and below, use the single-column mobile layout with collapsible navigation. Select opens a centered native modal dialog with an inert background and scroll locking, and does not resize its parent. Dialogs fit available width and height. Target viewport checks: 1280×720, 1366×768, 1440×900, 1920×1080, 390×844 and 320×568.

Reference: https://ui.shadcn.com/docs/installation/vite

Verify with npm run check, npm run build, npx tsc --noEmit, npm test and Playwright (Chromium, Firefox, WebKit). Check dashboard, learn, exam intro/run/result/review and backup at desktop/tablet/mobile sizes.

## Independent identity

Use generic Lucide educational icons only (BookOpen for the app identity). Do not use Anthropic/Claude logos, stylized starbursts resembling their marks, or official brand assets. Certification names are descriptive references; the practice app is independent and unaffiliated.

## Interaction states

Use the current certificate's contrast-safe primary color for current selections: filled segments, primary-soft answer/domain surfaces with strong borders, a visible selected label, and solid or outlined current-question markers. Exam answered state uses the certificate's primary rather than green (not graded); correct/incorrect and flagged states retain green/red/amber. Keyboard focus remains separately visible. Selection does not change control dimensions except the answer's explicit selected label.

## E2E performance

CI keeps Chromium, Firefox and WebKit coverage, using two workers per browser and a fresh browser context per test. The 45-second test budget also bounds fixture teardown; action/navigation limits are 10/15 seconds. Trace and failure screenshots remain available; video is opt-in via `E2E_VIDEO=1 npm run test:e2e` (or the equivalent environment setting on Windows). To compare worker counts, override with `npm run test:e2e -- --project=webkit --workers=1`. Superseded pull request runs are cancelled; main runs are not interrupted. Compare actual Playwright durations before increasing worker count further.

The laptop workspace (901–1535 CSS px) prioritizes reading with a narrow sticky question map, a wider question column, on-demand settings and document scrolling. Questions grow naturally; never impose a viewport-height scroll container on question content. Wide desktop retains a two-column learning workspace and a third sidebar only for exam overview. Compact spacing and sticky action controls reduce unnecessary vertical travel without truncating questions or answers. The certificate scope provides a single primary/accent color, including confirmation dialogs; correct/incorrect/warning colors remain semantic.

Reserve green for verified correct answers and passing results; red for incorrect answers/errors and amber for warnings/flags. Certificate identities use violet, slate, magenta and blue, never semantic grading hues. Before grading, selections use a circle-dot and an explicit selected label; after grading, correct and incorrect answers have explicit labels in both practice and review. Offline status is neutral.

Navigator: show question numbers only, with bold weight for the current question, semantic colors and accessible status names. No legend, count, or multi-answer badge; the question itself still tells the learner how many answers to select. The toolbar contains one settings trigger. All learning controls live in a responsive settings modal with labeled icon actions. Settings apply immediately; closing the dialog does not reset or discard changes. Nested Select dialogs lock document scrolling until the parent settings dialog closes. Close settings before opening a destructive confirmation.

Keep production learning, backup compatibility, and full backup/exam restoration in separate independent tests. Seed persisted state from the real question bank and valid ledger fixtures for backup tests; learning still verifies actual UI-created history and export. No shared browser state, global timeout increase, or retries.

Keep answer selection geometry stable: use primary border, ring, and letter marker plus aria-pressed; no inserted selected label before grading. Language is a Select. Frequent learning actions (reshuffle, retry wrong, reveal) remain one click away outside settings; a compact second toolbar row is allowed on phones. Consolidate reset/new round into one clearly labeled action that regenerates the current filtered list, clears round answers and results, disables reveal, and retains memory history. Confirm before clearing existing progress.

The new-round action is also available directly in the quick-action toolbar; settings contains only preferences. On narrow phones icon-only controls retain accessible labels, and destructive reset still requires confirmation when progress exists.

The learning navigator uses the Domain Select as its header instead of a static question-list heading. Its accessible name remains Domain, the trigger is available even when the mobile question grid is collapsed, and choosing a domain applies the existing learning filter without opening settings. Exam setup and active exam navigation remain unchanged.

Learning has no question-count preference: newly generated rounds include the full intersection of the selected domain and memory status. Both filters are visible in the navigator, including while its mobile grid is collapsed. Existing saved size-limited snapshots resume unchanged until regeneration, and older backups remain accepted. Memory filtering retains the existing new-round semantics (round answers/results clear, memory history is retained). Exam size selection is unchanged. Settings now contains only language and order preferences.

The navigator has a single filter dialog with draft multi-select pill tags for domains and memory filters. Empty selection means unrestricted; within a group matches are OR, across groups AND. Apply atomically, keep current answer/check history, and allow cancel without mutation. Persist arrays when applied, accept old scalar settings and backups. Counts reflect the draft domain union; overlapping memory filters never duplicate questions.

Memory filter tags display counts in compact separate numeric badges, including zero. Counts follow the draft domain selection and are not part of the visible tag label; selected tags retain the same badge geometry.

## Full HD workspace

At 1800 CSS px and above, align the practice header and workspace to an 1840px maximum. Learning uses a 320px navigator (seven columns) and a reading column up to 1440px; exam runs use a 320px navigator, flexible reading column and a 280px overview. The question stem is 18px and answer text 17px at this breakpoint. Exam setup separates scope and configuration in a wider two-column panel. Preserve natural document scrolling and compact progress/toolbar controls; do not add dashboard widgets or extra reading columns. Keep smaller viewport layouts intact.

## Overlay components

Use the shadcn/ui Radix Dialog, AlertDialog, Sheet and Select components in src/ui/components. All modal content is portaled into the certificate theme root when available, preserving certificate colors. Radix owns focus trapping, Escape, outside dismissal, scroll lock and focus restoration. Settings, filters and charts remain centered dialogs; mobile exam navigation uses a bottom Sheet; confirmation uses AlertDialog; single-choice controls use Select with anchored options. No native dialog controllers or custom scroll-lock selectors.
