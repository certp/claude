# Claude Cert UI

The application uses locally owned shadcn/ui-style primitives, adapted to the existing React 19, Vite and Tailwind v4 SPA. The Button, Card and Badge follow shadcn New York composition; Progress is an accessible native implementation and confirmation dialogs retain Radix Alert Dialog. No new runtime dependency is needed for this set.

- Theme preferences: System follows OS (Arctic Blue in dark mode), Light, and eight selectable dark palettes. Palettes are defined in `src/core/theme.ts`; CSS consumes semantic tokens. Preferences are stored locally and synchronized across tabs. No gradients or glow on practice controls.
- Certificate colors identify tracks; dark practice controls use the selected theme's accent. Grading colors remain semantic.
- Home dashboard contains independent learning and exam actions; backup stays home-only.
- Existing session, memory, scoring, routing and question-bank logic is unchanged.
- Preserve responsive question navigation, keyboard interactions, and stable E2E selectors.

Reference: https://ui.shadcn.com/docs/installation/vite

Verify with npm run check, npm run build, npx tsc --noEmit, npm test and Playwright (Chromium, Firefox, WebKit). Check dashboard, learn, exam intro/run/result/review and backup in both themes at desktop/tablet/mobile sizes.

## Independent identity

Use generic Lucide educational icons only (BookOpen for the app identity). Do not use Anthropic/Claude logos, stylized starbursts resembling their marks, or official brand assets. Certification names are descriptive references; the home footer clarifies that the practice app is independent and unaffiliated.
