# Claude Cert UI

The application uses locally owned shadcn/ui-style primitives, adapted to the existing React 19, Vite and Tailwind v4 SPA. The Button, Card and Badge follow shadcn New York composition; Progress is an accessible native implementation and confirmation dialogs retain Radix Alert Dialog. No new runtime dependency is needed for this set.

- Semantic theme tokens and system dark mode. Dark mode uses the Aurora palette: layered indigo surfaces, violet-to-cyan action gradients and restrained ambient lighting. Cyan means selection/navigation; mint and rose are reserved for grading states. Dark mode preserves the original light-mode palette.
- Certificate colors identify tracks on the dashboard. Dark practice surfaces use a consistent cyan selection accent; light mode retains certificate accents.
- Home dashboard contains independent learning and exam actions; backup stays home-only.
- Existing session, memory, scoring, routing and question-bank logic is unchanged.
- Preserve responsive question navigation, keyboard interactions, and stable E2E selectors.

Reference: https://ui.shadcn.com/docs/installation/vite

Verify with npm run check, npm run build, npx tsc --noEmit, npm test and Playwright (Chromium, Firefox, WebKit). Check dashboard, learn, exam intro/run/result/review and backup in both themes at desktop/tablet/mobile sizes.

## Independent identity

Use generic Lucide educational icons only (BookOpen for the app identity). Do not use Anthropic/Claude logos, stylized starbursts resembling their marks, or official brand assets. Certification names are descriptive references; the home footer clarifies that the practice app is independent and unaffiliated.
