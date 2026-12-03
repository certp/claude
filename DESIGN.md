# Design system — Claude Cert Practice

## 1. Visual identity and principles

A compact, reading-first certification practice workspace. Prioritize questions, answers and progress over decorative dashboards. Use a single light appearance regardless of OS preference. The app is independent and unaffiliated: use generic Lucide educational icons (BookOpen for identity), never official Anthropic logos or lookalike marks.

## 2. Colors and tokens

Use semantic Tailwind v4 utilities backed by [styles/app.css](styles/app.css). Do not hardcode colors in feature components. The following values document the current palette; update the implementation and this document together.

| Role              | Token              | Value             |
| ----------------- | ------------------ | ----------------- |
| Background        | background         | #f1f3f8           |
| Card              | card               | #ffffff           |
| Secondary surface | secondary          | #f4f4f5           |
| Text              | foreground         | #18181b           |
| Muted text        | muted-foreground   | #71717a           |
| Border/input      | border             | #e1e5ed           |
| Default primary   | primary            | #4f46e5           |
| Primary text      | primary-foreground | #fafafa           |
| Correct           | ok / ok-soft       | #15803d / #f0fdf4 |
| Incorrect         | bad / bad-soft     | #dc2626 / #fef2f2 |
| Warning           | warn / warn-soft   | #a16207 / #fef3c7 |

Certificate primary colors come from [certificates.ts](src/catalog/certificates.ts): CCAR-F violet #6d28d9, CCAO-F terracotta #a34d35, CCDV-F magenta #a21caf, CCAR-P indigo #4f46e5. Every certificate uses the same CSS token derivation under `[data-cert-theme]`: mix primary into the shared neutral base #fdfcfb at 6% for background/workspace, 14% for header tint, 5% for secondary and 20% for border; primary-soft mixes primary at 12% with white. Only the catalog accent differs per certificate. Apply the workspace background at every viewport width; keep reading cards white and semantic colors unchanged. Do not add certificate-specific CSS overrides. Portaled overlays inherit the certificate theme. Green means verified correct/passing, red means incorrect/error, amber means warning/flag. Unchecked selections and answered exam questions use primary, not green.

## 3. Typography, spacing and surfaces

Use the Inter / Segoe UI / system sans-serif stack and system monospace for code. Headings are semibold with tight leading. Use compact 12–14px control labels, readable question text, use 16px stems and answers at all viewport widths, and use 16px explanations on phones and at 1800px and above. Use medium-weight stems; emphasize only the actual ask and semantic highlights. Study tips remain 16px at 1800px and above. Prefer the Tailwind spacing scale, compact gaps (8–16px), and semantic radius tokens (base 12px). Cards use subtle borders and shadows, not heavy decoration. Keep control geometry stable across states; allow text wrapping rather than clipping essential content.

## 4. Components and interactions

Use locally owned shadcn/ui components in [src/shared/ui/components](src/shared/ui/components), Base UI (`base-nova`), React 19, Tailwind v4 and Lucide. Shadcn-first is mandatory: inspect existing local components first, then the official Base UI registry. Install missing official primitives rather than implementing equivalents. Compose them in features; custom primitives require a documented justification and reviewer approval. Use raw elements for semantic layout and native links, not as replacements for supported interactive primitives. Do not rebuild modal behavior or single-choice selection from scratch. Use CVA and cn for reusable variants. Compose Base UI triggers and close controls with `render`, not `asChild`. Keep styling in JSX utilities; global CSS is reserved for tokens, base styles and shared animations.

| Pattern                                         | Component                          |
| ----------------------------------------------- | ---------------------------------- |
| Settings, filters, memory charts, exam deadline | Dialog                             |
| Destructive or consequential confirmation       | AlertDialog                        |
| Mobile learning and exam navigation             | Snap Drawer                        |
| Single-choice language and backup policy        | Select                             |
| Date/time selection                             | Calendar and shared DateTimePicker |
| Progress, surfaces, actions, status             | Progress, Card, Button, Badge      |

Base UI owns modal focus trapping, Escape, outside dismissal where appropriate, scroll lock and focus restoration. Select opens anchored options, not a separate native dialog. No native dialog controllers or custom scroll-lock selectors. Dialogs fit the viewport with scrollable content and accessible titles. Preserve nested overlay behavior and certificate theme.

### Composition and spacing

Keep shared primitive APIs composable: Select root/trigger/value/content/item, Progress root/track/indicator, and independent Dialog/Drawer layouts. Compose labeled controls with Field and FieldLabel; keep business state in feature components. A composite picker may expose a single controlled draft value. Use ToggleGroup for related selection controls and Toggle for independent pressed actions. Preserve click-to-deselect behavior for answer choices; use radio/checkbox semantics only where they match the domain interaction. Use Button variants directly rather than a parallel class mapping. Shared Button owns rounded-lg geometry, flat surfaces, theme-aware hover and disabled styling across all viewports. Primary uses primary fill and primary-soft when disabled; secondary uses a neutral tinted surface for navigation and supporting actions; outline uses a white card surface and subtle border for filters and other distinct controls; ghost is reserved for low-emphasis actions; destructive retains error semantics. Disabled controls retain opacity and accessible disabled semantics, not dark outlines or a global faded effect. Feature code may adjust placement and size, not override these visual states. Question map and answer selection retain their domain-specific semantic states. Use native semantic elements for links and file input. Use Tailwind’s 4px spacing scale (1 = 4px): 1–2 for inline gaps, 3–4 for related controls and panels, 5–6 for larger sections; use half steps only for compact control geometry. Prefer scale utilities over arbitrary pixel spacing. Preserve minimum 44px touch targets and allow viewport/safe-area calculations where needed.

## 5. Responsive layout

Use Tailwind's named `sm`, `md`, `lg`, `xl`, `2xl` breakpoints, and the shared `xs` (24.375rem), `laptop` (75rem), `desktop` (90rem), `3xl` (112.5rem) extensions in styles/app.css. Use `max-md`, `md:max-lg` and `lg` for phone, tablet and desktop layouts respectively. All breakpoint definitions use rem; do not use arbitrary `min-[…px]` or `max-[…px]` variants in components. The pixel widths below assume the browser default 16px initial font size.

| CSS viewport width | Layout                                                                                               |
| ------------------ | ---------------------------------------------------------------------------------------------------- |
| Below 768px        | Compact phone workspace; two-row progress, snap Drawer, inline review navigator                      |
| 768–1023px         | Tablet reading workspace; single-row toolbar and progress, snap Drawer, inline review navigator      |
| 1024–1535px        | Reading-first workspace with narrow sticky navigator                                                 |
| 1536–1799px        | Wide desktop; dedicated exam overview where applicable                                               |
| 1800px and above   | 1840px maximum workspace; 320px navigator, up to 1440px learning reading column, 280px exam overview |

Keep questions in natural document flow; never impose a viewport-height scroll container on question content. Use compact sticky header and footer actions without obscuring content. Below 1024px use the shared compact workspace breakpoint (Tailwind lg (64rem) and compactWorkspaceQuery): one header row, quick actions in the options dialog, and snap Drawer navigation. Tablet widths 768–1023px keep the full certificate identity, 16px workspace gutters, a centered reading column up to 900px, and one progress/control row with a stacked count and track. Phones keep the existing two-row progress and compact identity. At 1024px and above use the desktop sidebar. Use a subtly certificate-tinted workspace, an inset rounded tinted header and a compact progress area on the workspace background, a white question Card and a distinct white action bar. Keep the compact header at or below 72px and the initial question stem within 220px from the top. Place quality warnings between the stem and the choices, in a full-width row so long warning labels do not crowd the question header. Use compact localized selection-count labels below 390px while keeping the full instruction accessible. Hide zero-only memory counters visually on phones while preserving accessible text; retain nonzero counters and deadline notices. Use a lightly tinted disabled primary action without a heavy border, and preserve real disabled semantics. Keep 8px outer gutters and 12px question padding. Give unselected answers a light workspace surface and preserve the primary color for active navigation and selections. Do not flatten all surfaces into white. Separate passive progress from interactive controls on phones: a compact first row with studied count and a clearly visible segmented Progress track, followed by a dedicated action row. Render the filter as an outlined Button with a filter icon, current scope, a trailing chevron and an active-filter state. Use distinct outlined calendar and statistics Buttons with accessible labels, visible short labels from 390px, and 44px minimum targets. An active deadline remains visually identifiable; its full countdown is available in the accessible name. Do not use bare text or transparent icon controls for these actions. Open the learning navigator from the bottom action bar in the shadcn Base UI Drawer on phones and tablets; keep the review navigator inline below 1024px. Learning and active exam share snap points at 55% and near full height, a swipe handle, safe-area padding, internal scrolling and close-on-selection. Swiping down, Escape, the close button and backdrop dismissal restore focus. Keep the desktop navigator unchanged. The compact footer groups a 44px icon-only previous button and the question navigator on the left; on tablets the navigator retains its text label and the primary action aligns to the right, while on phones it fills the remaining width. Hide the keyboard hint below 1024px. Use the shared disabled primary style on every viewport. Preserve the desktop action layout. Keep the question selector visible with compact locale codes; its options retain full names. On narrow phones icon-only actions retain accessible names; touch targets should be at least 44px. Check 320×568, 375×812, 390×844, 393×852, 430×932, 767×1024, 768×1024, 834×1210, 1023×900, 1024×900, 1194×834, 1280×720, 1366×768, 1440×900 and 1920×1080.

## 6. Screen patterns

### Home

Use light certificate cards on a slate workspace with a tinted icon, neutral typography, progress and a single entry action. Avoid full-bleed gradients and dense nested cards. Keep statistics compact and backup home-only. Do not add redundant buttons or dashboard widgets.

### Learning

Settings contain interface language and question order (Theo đề gốc / Ngẫu nhiên), applied immediately. Question and explanation languages are independent of the interface. In learning and post-submit review, put one compact Select at the right edge of each content header. The question selector offers original, translated and bilingual renditions; the revealed explanation selector offers individual locales and the existing follow-interface option. Each selection persists immediately, across questions, views and reloads. No duplicate settings or temporary overrides. Offer only installed content locales. Missing translations have an explicit notice, never an implicit fallback. Keep reshuffle, reveal/hide answers and new round one click away on desktop; on phones and tablets expose them together in the options dialog. Reshuffling preserves progress and priority order when applicable. New round clears current answers/results, disables reveal, regenerates the filtered list and preserves memory history; confirm if progress exists.

The navigator displays question numbers, bold current question, semantic states and accessible status names. No legend, count or multi-answer badge. The filter trigger stays in the compact progress strip when the compact navigator is closed; on desktop it stays in the inline navigator. Filters use draft multi-select domain and memory tags with stable count badges, including zero. Empty means unrestricted; OR within each group, AND across groups. Apply atomically, preserve existing answer/check history; cancel discards drafts. No learning question-count preference.

Before grading, use primary border/ring/letter marker and aria-pressed without inserting a selected label. Multi-answer count may be shown separately. After grading, show explicit correct/incorrect feedback. When an explanation references source choice letters (CCAR-P), show the original choice identifiers only after grading, alongside the normal shuffled-choice feedback. Keep progress and exam-deadline controls compact; detailed memory charts open on demand.

### Copying protected content

Use one shared icon Button beside the question-language control and one beside the explanation-language control. The question action copies the current stem and all displayed choices in shuffled order, including both displayed languages in bilingual mode. It never includes correctness or explanation. The explanation action is available only for a revealed, nonempty explanation and copies that locale with resolved answer references. Keep accessible labels, 44px touch targets on phones and localized success/error feedback. Copy on demand only; do not create hidden DOM text, persist copied content, or expose a bank export.

### Selecting protected text

Render selectable surfaces with numeric grapheme geometry from the same worker layout, never a DOM text layer. Drag on the question stem or revealed explanation, or long press a word on touch devices and adjust either handle. Use a compact floating toolbar of shared Buttons for copying, marking/unmarking and clearing the active selection. Copy only the selected range and honor Ctrl/Cmd+C and Escape; keyboard selection uses Shift+Left/Right. Preserve normal touch scrolling before a long press. Answer choices retain their ordinary single click/tap and keyboard activation without a mode switch. Drag or touch long press directly on their text to select it; suppress only the click belonging to a recognized selection or canceled gesture. Keep checked/review choices non-activatable but their text selectable. Toolbar controls stay outside the answer control in a portal; interaction with the toolbar must never select an answer. Highlights are in-memory offsets for the current mounted surface, survive same-content reflow, and are discarded when that surface unmounts or its identity changes. Selection cannot cross separate canvas sections or locales. No durable annotation storage or private text in DOM, state or logs.

### Exam

Separate scope and configuration during setup. Active exams use primary for answered questions and amber for flags; do not reveal correctness before submission. Confirm submission and show read-only review with semantic grading states. Preserve the dedicated desktop overview and mobile snap Drawer.

## 7. Accessibility and content

Use descriptive Vietnamese action labels, accessible names for icon buttons, visible keyboard focus, semantic roles and state attributes. Do not rely on color alone. Target WCAG AA contrast; respect reduced motion. Preserve stable E2E selectors and avoid layout shifts on selection, opening overlays or grading. Provide explicit loading, empty and error states. Keep English question content and translation behavior intact.

## 8. Maintenance and verification

Read this document before changing UI. Update it in the same PR when a design decision changes; do not append superseded historical rules. Review shared components and tokens first. Keep session, scoring, memory and storage contracts separate from visual changes.

Run npm run check, npm run build, npx tsc --noEmit and npm test. Verify critical journeys on Chromium, Firefox and WebKit; use the opt-in browser UI suite for detailed viewport checks. Test keyboard focus, nested overlays, touch, contrast, overflow and stable geometry. Keep private question content out of public diagnostics. Review real rendered screens at 393px width before claiming visual parity; a conceptual mockup or successful CI alone does not establish parity.

Reference: [shadcn/ui](https://ui.shadcn.com/docs/installation/vite).

### Language behavior

The question-language selector controls stems and choices. Learning and post-submit review support English, Vietnamese and explicit bilingual display. In bilingual mode English is primary (16px), Vietnamese is below (14px, or 16px at 1800px and above; italic, normal weight, muted), separated by a subtle left rule and 12px spacing for stems, 4px spacing for choices. Each option has one label and one selection target. Request both current-question renditions only in bilingual mode and join by stable choice key. Active exams remain single-language; bilingual study preference defaults to English for exam setup. Legacy bilingual storage values still normalize to Vietnamese. Explanation language defaults to the interface language, with an independent override. The revealed solution has an independent persistent language Select in either interface language. Show only the requested explanation. After revealing answers in learning or post-submit exam review, show a compact, neutral localized empty state if the requested explanation is absent or blank, including when no locale has content. Keep the answer visible and preserve the explicit language selector; never display an automatic fallback. Loading and errors remain distinct from missing content. A separately available caution or tip may still appear; do not manufacture one for an absent explanation. Do not load an explanation pack before a solution is revealed, or load question text in the explanation language unless it is selected separately. During a solution-only language change, keep the question and answer state mounted, reserve the measured solution height through loading or error, then release only the space that can be removed without clamping the current scroll position. Release any remaining reserve as the reader scrolls away. Do not re-run review navigation scrolling on language changes. Keep content in natural document flow. During reading-mode changes, retain the same question and reveal state until the requested display is ready; report loading or retryable errors without discarding the visible question. Never retain content across different question IDs or reveal boundaries. Keep the question Card and navigation mounted while the next question loads; preserve only measured geometry until all new protected surfaces have painted. For same-question locale changes, keep the existing canvas visible while the replacement frame is requested, then replace pixels in one synchronous paint; do not store additional frames or decrypted text. Hide stale pixels on errors and clear canvases on identity changes and unmount. Do not insert a visible loading row for a same-question language change. An unpainted canvas has zero CSS height, not the intrinsic 1:1 aspect ratio. On browsers supporting same-document View Transitions, navigation and language changes use the browser-owned outgoing snapshot until the committed reading revision has painted or the browser cancels the transition. Do not release a snapshot based on an application timer. Answer choices are disabled until the committed reading frame is ready and the native transition has finished. A newer navigation or language request cancels the prior transition and applies updates in order. Worker surface scheduling must not depend on requestAnimationFrame during a native snapshot. Disable transition animation and cross-fades. Older browsers use the stable card geometry and direct frame updates; do not cache an additional application screenshot. Japanese, when a question pack exists, uses upright text and more generous line height.

### Preview environments

The application footer shows the version. Preview builds append the PR number and its seven-character head commit SHA. The revision label tooltip includes the full PR head and actual checked-out build commit (which may be a synthetic merge commit). Production and local development omit preview metadata. Do not alter the production origin or storage keys.
