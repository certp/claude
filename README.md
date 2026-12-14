# Claude Cert Practice

TanStack Router / React practice app with Tailwind CSS v4 and four client-side certification question banks. Static SPA deployment, no backend or account required.

## Design system

[DESIGN.md](DESIGN.md) is the canonical UI/UX specification. Read it before changing UI and update it alongside design changes.

## Repository structure

See [architecture](docs/architecture.md) and the [AI review skill](.agents/skills/code-review/SKILL.md).

- `src/app/routes/`: Typed code-based routes and metadata.
- `src/app/main.tsx`: React 19 browser entry point.
- `src/app/router.tsx`: explicit typed TanStack Router route tree.
- `src/features/practice/PracticePage.tsx`: React page composition and persisted session lifecycle.
- `src/features/home/HomePage.tsx`, `src/features/backup/BackupPanel.tsx`: React home and full backup components.
- `src/features/learn/LearnPage.tsx`, `src/features/exam/ExamPage.tsx`: React practice pages, domain transitions, and session hooks.
- `vite.config.ts`: Vite+, Tailwind v4, Vitest, Oxlint and Oxfmt configuration.
- `src/shared/core/`: legacy hash routing, storage and question-session helpers.
- `src/catalog/`: certificate blueprints, question-bank loading and selection controls.
- `src/features/learn/`, `src/features/exam/`: session persistence and React pages; exam sampling, scoring and review.
- `src/features/memory/`, `src/features/backup/`: learning ledger, statistics, journal recovery and full backup.
- `src/features/home/`, `src/shared/ui/`: home and reusable rendering components.
- `styles/app.css`: Tailwind v4 theme tokens, custom responsive variant, animations and minimal global base. Component styles live in JSX utility classes.
- `tests/architecture.test.ts`: module syntax, dependency graph and HTML shell checks.
- `questions/` is a pinned Git submodule of [certp/questions](https://github.com/certp/questions) (private).
- `data/`, `src/catalog/private/` and `scripts/private/` are ignored local build inputs generated (banks) or copied (protection implementation) from the submodule by `npm run questions:prepare`.
- `data/ccaf.json`: 283 Claude Certified Architect questions.
- `data/ccao.json`: 193 Claude Certified Associate questions.
- `data/ccdf.json`: 155 Claude Certified Developer questions.
- `data/ccap.json`: 113 Claude Certified Architect Professional practice questions (unverified answers, seven November 2026 blueprint domains).
- `tests/question-banks.test.ts`: data validation, official domain IDs and English-content regression checks.
- `tests/exam-sampling.test.ts`: domain-weighted mock-exam regression tests.
- `tests/exam-scoring.test.ts`: exact-answer scoring, per-domain accuracy and practice-target regression tests.
- `tests/question-review.test.ts`: read-only post-submit answer review and shuffled-option regression tests.
- `tests/memory.test.ts`: memory, storage journal, session and backup regression tests.
- `tests/e2e/`: critical Playwright Test scenarios and static production-site fixture.
- `tests/browser-ui/`: opt-in browser-specific visual/layout regression tests.
- `tests/learning-ui.test.ts`: React SSR checks for progress and memory status.
- `playwright.config.ts`: cross-browser E2E configuration and diagnostics.
- `docs/exam-blueprints.md`: official pre-December-7-2026 exam domains, weights and scope-review notes.

## Run locally

Use Node.js 26.13.1 LTS, pinned in `.node-version` for local development and CI. Node.js runs the TypeScript build and E2E fixture scripts natively. CI release-policy checks use a standalone native Rust CLI (`tools/ci`), pinned to Rust 1.100.1 and Edition 2024 by the root `rust-toolchain.toml` and Cargo manifest. Install the pinned toolchain with `rustup toolchain install`. Cargo fetches locked dependencies once and then builds offline. The fixture job uploads native binaries for reuse in downstream jobs; Playwright containers do not need the Rust toolchain. Before running local npm build/test or synthetic setup, run `cargo fetch --manifest-path tools/ci/Cargo.toml --locked` and `cargo build --manifest-path tools/ci/Cargo.toml --release --locked --offline --bins`. Native tooling handles synthetic generation, materialization, private-log filtering, static build orchestration, deployment seals and preview lifecycle; the compile and prepare adapters still invoke the pinned private protection engine and Vite through Node.js. Rust obtains the build seed and build ID from the operating system CSPRNG. CI checks Rust formatting, Clippy and unit tests. The frontend build and browser runtime remain TypeScript.

```sh
git clone --recurse-submodules https://github.com/certp/claude.git
cd claude
npm ci
npm run dev
```

Access to the private repository is required. For an existing checkout, or after pulling a new submodule revision, run `git submodule update --init --checkout`. The parent repository's gitlink pins the revision; normal updates never follow the latest remote commit automatically. `npm run dev`, `npm run build`, `npm test` and `npm run test:watch` refresh the ignored build inputs automatically. To prepare them separately for editor TypeScript diagnostics or direct tooling commands, run `npm run questions:prepare`. Do not commit the generated raw files or private implementation into the parent repository.

For production, run `npm run build`; the static site is emitted to `dist`. Set `APP_BASE=/claude/` for a GitHub Pages project site. The Vite build emits one HTML shell and the build script copies it to the six known practice paths, so deep links and refresh work on GitHub Pages without a server or rewrite rule. No server bundle is emitted. GitHub Pages must use **Settings → Pages → Source: GitHub Actions**; the deploy workflow publishes only the generated dist directory. Legacy hash bookmarks redirect to the corresponding route. The app origin and localStorage keys must remain unchanged to keep local progress.

## Release version

The root `VERSION` file is the single stable SemVer release version (`MAJOR.MINOR.PATCH`). Normal PRs (including documentation, CI and question sync) must use a Conventional Commit PR title (squash-merge policy) and add a unique `changelog/<patch|minor|major>-<name>.md` file containing one Markdown bullet; do not change VERSION or existing release notes. Commitlint checks the PR title, including title edits; use `!` in the title for breaking changes, not only a body footer. `feat:` maps to minor, any allowed type with `!` maps to major, and all other allowed types (`fix`, `perf`, `refactor`, `docs`, `ci`, `chore`, `build`, `style`, `test`, `revert`) map to patch. Every new fragment must match its PR title and use the actual PR-number prefix defined in [changelog/README.md](changelog/README.md). The existing untyped fragments at migration are explicitly grandfathered; no new untyped fragments are allowed. Keep private question content out of release notes. CI checks the PR merge result against its target commit.

When the accumulated changes are stable, use **Actions → Release → Run workflow** on `main` (no version input). The workflow checks out current main, computes the next version, aggregates pending notes and opens or refreshes `release/v<version>`; it never merges. Rerun it after new changes merge. Repeated runs reuse the matching PR without pushing unchanged commits. If the computed version changes, it creates the replacement and closes the previous policy-valid release PR. Unexpected release branch history or multiple open release PRs require manual review. An empty pending queue is a no-op.

The workflow uses the built-in `GITHUB_TOKEN` (`github.token`) with Contents and Pull requests write permissions; no additional token secret is needed. In Settings → Actions → General → Workflow permissions, enable **Allow GitHub Actions to create and approve pull requests** if it is not already enabled (subject to organization policy). GitHub may hold CI runs for bot-created or updated PRs until a maintainer selects **Approve workflows to run** on the PR. Approve those runs and wait for the required checks before merging; no approval or branch protection is bypassed. No private question-bank access is required for preparation. Publication and deployment remain in Verify after a manual merge.

For manual preparation, start a dedicated release branch from up-to-date main and run:

```sh
rustup toolchain install
cargo fetch --manifest-path tools/ci/Cargo.toml --locked
cargo build --manifest-path tools/ci/Cargo.toml --release --locked --offline --bins
next=$(tools/ci/target/release/release-policy next)
tools/ci/target/release/release-policy prepare auto
git add VERSION CHANGELOG.md changelog
git commit -m "chore: release v$next"
```

The highest pending bump wins (major > minor > patch), including on the 0.x series. An empty pending queue fails rather than releasing. `prepare <version>` is also supported but rejects anything other than the computed version. Open a release PR containing only these generated changes; regenerate against updated main if new entries merge first. CI verifies the exact computed VERSION, consumes all pending entries and preserves release history. Keep the required Verify check on main and do not bypass it; squash using the validated PR title. Require Verify, Synthetic E2E and Private smoke checks and up-to-date branches on main; remove any obsolete standalone version-bump requirement.

Only a main push with a verified VERSION increase creates the matching `vMAJOR.MINOR.PATCH` tag and GitHub Release after CI passes, then deploys Pages from that same commit. Normal main pushes and manual verification never deploy production. Re-run the original release workflow on failure; do not bump again or move a published tag. Finish one release before merging the next. If a newer VERSION has already merged, an older run skips Pages deployment. Vercel PR previews use synthetic questions only.

For recovery of an already published release, use **Actions → Redeploy Production → Run workflow** on `main`. It resolves the current VERSION to its existing published, non-prerelease tag, checks that the tagged commit belongs to main history and has the matching VERSION, and rebuilds that exact revision (including its pinned question bank), not unreleased main changes. It reuses Verify, Synthetic E2E, Private smoke, the real-bank artifact seal and the existing `github-pages` environment. It does not create or modify a release/tag, change VERSION or deploy previews. A missing release/tag or a newer version during recovery fails closed; retry the original release workflow if publication is incomplete. Ensure Pages Source is GitHub Actions and approve the deployment if required.

The production build publishes `version.txt` with the release version and a unique build UUID as SemVer build metadata (for example `0.1.0+<uuid>`). This lets open tabs detect a new deployment even when the same release is rebuilt; the metadata is not part of release precedence. Development mode does not poll for deployments.

## Code style and quality

Use the single Vite+ configuration in `vite.config.ts`. Oxfmt organizes imports and Tailwind utility classes; Oxlint enforces blank lines around functions and exports. The VS Code workspace recommends the official Vite+ extension pack and enables formatting and Oxc fix actions on save.

```sh
npm run fix    # Format and apply safe lint fixes
npm run check  # Check formatting and lint, report all failures
```

Commit the resulting source changes. CI checks rather than silently rewriting files. Question banks, generated routes and the npm lockfile remain excluded from automatic formatting.

## Synthetic question bank (agent/debugging)

The generator is idempotent: rerunning in a verified synthetic workspace preserves its existing records; a modified or mixed workspace fails closed. Across clean workspaces with the same generator and inventory, IDs, choices, answer keys and localized content are byte-identical. Build keys, IVs and build IDs intentionally change on each build. The synthetic generator uses seed 109 and independently authored robot-test labels. It creates v7 records for every certificate with the same public inventory sizes, stable synthetic-prefixed IDs, single/multiple answers, English, Vietnamese and Japanese renditions, six independent fictional scenarios, varied answer counts, long/short content, HTML/code/lists/quotes, Unicode, choice references and occasional missing Vietnamese or Japanese explanations. Japanese content and EN + JA bilingual mode are enabled only in synthetic builds; UI language remains English/Vietnamese. It never reads the real corpus.

From a checkout with the private submodule available, run:

```sh
npm run questions:synthetic
# cd to the printed temporary workspace
export QUESTION_BANK_SOURCE=synthetic
npm ci
npm run dev -- --port 5174 --strictPort
```

The workspace contains tracked working-tree files, four allowlisted engine/assembler files, and generated synthetic records; it has no private submodule Git history or real question files. It is a separate directory: changes must be applied back to your original checkout. On Windows set the environment variable using your shell's syntax. Use a separate browser origin (port 5174 for development, 4174 for E2E); never import real user backups into it.

To debug the production-equivalent worker, encryption, language packs and canvas:

```sh
export QUESTION_BANK_SOURCE=synthetic
export QUESTION_BANK_ORIGIN=http://127.0.0.1:4174
npm run build
npm run questions:prepare
npm test
npm run test:e2e
```

The same Playwright configuration enables failure screenshots and traces for verified synthetic builds. In CI, the synthetic lane fetches only the pinned assembler and three engine inputs from the private repository, not its corpus. The fixture-only tests run without private credentials (`npm run test:synthetic-fixtures`). Full engine-backed tests still need the private engine, and production remains restricted. Synthetic CI builds independently in three parallel jobs, verifies the generated records, aggregates and build seal, and runs Chromium and Firefox together while keeping WebKit in two native Playwright shards. Both synthetic and private browser jobs use GitHub-hosted `ubuntu-latest` runners with the official Playwright `v1.65.2-resolute` (Ubuntu 26.04) container, which includes browser binaries and system dependencies. Keep the image version aligned with `@playwright/test` and avoid installing browsers again in CI. The WebKit jobs use Playwright's built-in `--shard=1/2` and `--shard=2/2` options, which automatically partition discovered tests without a maintained test list. Private Smoke runs all three browsers in one job. The CI worker pool defaults to the smaller of two and the available logical CPUs (four workers caused widespread WebKit timeouts in the consolidated CI job); set the repository Actions variable `PLAYWRIGHT_CI_WORKERS` to a positive integer to benchmark another worker count. This is a shared worker limit across projects within each job. The diagnostic probe uses one worker. The GitHub Step Summary reports runner wall time, worker count, per-browser test counts and cumulative test duration, P50/P95 and slow opaque test IDs; compare both wall time and total runner time when tuning CI. Real-bank CI instead runs a focused encrypted-bank smoke suite on all three browsers, plus exhaustive HTML-renderer parity against native DOM on Chromium only. Private Vitest continues to verify editorial fingerprints, original text, all record renditions and other invariants. Those editorial checks are excluded from synthetic runs. The protected build continues to restrict build diagnostics because the engine itself is private.

In a real-bank checkout, use `node scripts/native-ci.ts private-check npm run test:e2e -- private-bank-smoke` for the smoke suite; the Playwright configuration only selects private smoke and HTML parity in real mode, and disables screenshots, traces and video even locally. The synthetic workspace is the default for full UI debugging.

Before enabling diagnostics, exact generated records and materialized aggregates are checked against the deterministic generator, and the complete build is checked against its post-verification SHA-256 seal. This detects accidental mixed or stale artifacts; it is not a signature against malicious modification.

Use `E2E_SMOKE=1 npm run test:e2e -- --project=chromium` in the synthetic workspace to reproduce private smoke tests with safe data; this is opt-in, not a duplicate CI suite. The Chromium CI job deliberately fails a separate synthetic home-page probe without a live canvas worker and checks that stdout, screenshot and trace exist before uploading the diagnostic artifact. A timeout is not an acceptable probe failure. Protected canvas behavior remains covered by browser regressions. Missing question locales, absent solutions and long stress records are tested in isolated reader fixtures without changing the main browser corpus.

The build verifies source provenance and writes `dist/question-source.txt` and `dist/question-build.sha256`; GitHub Pages accepts only sealed real-bank builds; Vercel PR previews accept only sealed synthetic builds. The preview job fetches the pinned engine/assembler files, never the real corpus. Synthetic diagnostics never enter deployment artifacts. Do not commit generated source banks or private engine files.

## Editing questions

Maintain the per-question source files, translations and question-specific audits in [certp/questions](https://github.com/certp/questions). After merging a bank change, explicitly update the pinned submodule revision in this repository:

```sh
git -C questions fetch origin
git -C questions checkout --detach <approved-commit-sha>
git add questions
npm run questions:prepare
npm test
```

Commit the gitlink update together with the required changelog fragment. This pins the input data version; encrypted output bytes vary per build because keys, IVs, protocol opcodes, binary layout and obfuscation seed are randomized.

### Sync the latest question release

In **Actions → Sync latest question release → Run workflow**, select the default branch and run the manual workflow. It resolves the latest published, non-draft, non-prerelease GitHub release in `certp/questions` to its exact commit (including annotated tags). If the gitlink already matches, the workflow exits without changing files or opening a new PR. Otherwise, it updates `questions` and adds a pending changelog fragment without changing VERSION, then opens or refreshes a PR from the reserved `automation/sync-question-release` branch. Re-running refreshes the branch from the current default branch and does not create duplicate open PRs. Do not make manual edits on this automation branch; it may be rewritten using a force-with-lease push. Use a separate PR for any required question-schema, count or compatibility changes.

The workflow uses the existing read-only `QUESTION_BANK_TOKEN` solely for release metadata and never checks out the private question repository. It uses the repository's `GITHUB_TOKEN` to push and create PRs by default: enable **Settings → Actions → General → Allow GitHub Actions to create and approve pull requests**. PR workflow runs created with this token may require approval. To trigger PR checks without that approval, optionally configure `QUESTION_SYNC_TOKEN` with a fine-grained PAT restricted to `certp/claude` (Contents: read/write and Pull requests: read/write). Do not grant write access to the private question bank. No automatic merge or production deployment is performed by this workflow; existing PR CI and review gates still apply.

GitHub Actions uses `actions/checkout` with `submodules: true` and the existing `QUESTION_BANK_TOKEN` repository secret (a fine-grained token with Contents: read access to `certp/questions` only, and public read access to this repository). Private source files are excluded from parent-project formatting, linting and Tailwind source discovery. The token is not persisted in Git configuration or passed to the build. Full verification is limited to trusted same-repository branches and main; fork PRs cannot access private banks. Do not expose raw question files in workflow logs or artifacts. Production Vite builds compress and encrypt each individual question with AES-256-GCM, using a fresh key per certificate/build and a unique random IV per record. A dedicated module Web Worker owns encrypted bank chunks and non-extractable Web Crypto keys. The main thread receives only question IDs, domains, answer counts and choice keys for filtering and shuffling, then requests the current question on demand. Unchecked learning and active exams receive no answer keys, explanations or tips; reveal/review requests return only the selected question's full content. The worker grades submitted answers one record at a time and returns booleans, not answer keys. Local development uses the same Worker protocol and reader, with an in-memory source adapter; production uses the encrypted record source. Grading caches only boolean results for the latest answer set per ID. Node/Vitest exercise both adapters. Pages binds the production build to its configured origin; set QUESTION_BANK_ORIGIN explicitly for custom deployments. Source maps are disabled and the static build checks for plaintext leakage. Real-bank CI does not upload question screenshots or E2E failure diagnostics. Build, typecheck and test output involving the real bank is captured by `ci-tools private-check`; only allowlisted summaries and source locations are printed. Use the synthetic workspace for full failure diagnostics, including local debugging. The leakage scan verifies the entire distribution's text and encrypted envelope schema, and round-trips all records; short common strings cannot be reliably distinguished from application UI text. The language-pack compiler reads one source question at a time, compresses and encrypts independently into dynamic nonempty binary packs: core, questions per locale and explanations per locale. Missing records have sparse manifest entries and are never fetched as fallbacks. The worker fetches core and the selected question pack first, verifies each pack hash, and keeps ciphertext for the session. Exam preparation downloads core and the selected question language before the timer starts; grading reads core only. Legacy untranslated explanations and study tips are preserved. Split key shares, diversified request opcodes and worker obfuscation remain in place. The private implementation is pinned alongside the bank through the Git submodule. Both key shares are still distributed to the browser: this is copy deterrence, not DRM or a security boundary, and previously published copies remain accessible.

Production compilation reads source records directly; the aggregate JSON is generated only for local development and test fixtures, not required for production builds. The private v7 source layout uses `questions/data/<cert>/index.json` (ordered IDs) and one `<id>.json` with explicit locale maps. `npm run questions:prepare` generates ignored aggregate fixtures for tests; production uses `--engine-only` and writes only encrypted binary chunks and metadata manifests. Preserve question IDs, ordered choiceIds, correctChoiceIds, domain, and all localized content. Questions and explanations are independent locale maps; tips belong to the explanation locale. A worker projects one question rendition and one optional solution rendition.

Vite generates `virtual:question-ids` directly from the question banks for home statistics; the private per-certificate index is the source of ordering. If question counts change, also update `QUESTION_COUNTS` in `src/catalog/question-counts.ts` and the expectations in `tests/question-banks.test.ts`. English fingerprints are intentionally pinned so an accidental change to the original English content fails validation.

Run:

```sh
npm test
```

Practice exams offer 10, 20, 30 and official-length (60/60/53) question sets. When all domains are selected, these modes sample questions according to the **November 2026 Anthropic exam weights** (valid before December 7, 2026). Select one or more domains using the checkboxes; the default is all domains. Single-domain exams draw only from that domain. Custom mixed exams normalize the selected domains' blueprint weights and include at least one question per selected domain when the size permits. The preview shows actual question quotas, and requested sizes are capped by the selected pool. `ALL` uses every item in the selected domains and therefore cannot enforce weights. Clearing all domains disables the start button. Domain selection persists across reloads and retakes; legacy single-domain settings migrate automatically. New exams and wrong-answer retries use balanced domain shuffling: no consecutive questions from the same domain when the sampled counts permit it; otherwise unavoidable repeats are spread evenly. Question selection and option ordering remain randomized, and existing saved attempts retain their original order. For official sources, exact quotas, and scope-review flags, see [Exam blueprints](docs/exam-blueprints.md).

Browser storage still uses the same keys and question IDs, so saved learning/exam data remains compatible.

## Practice exam scoring (not official Anthropic scoring)

- Every correct question counts as one point. Multi-answer questions require **the exact answer set** for credit; no partial credit is awarded. Omitted questions count as incorrect.
- The overall score is `correct / questions in this attempt`. The app's **80% accuracy goal** is a practice-only target (rounded up to a whole number of correct questions); it is **not** the official Anthropic passing threshold.
- The result screen reports each tested domain's `correct / tested`, accuracy, and published blueprint weight. Domains not included in the attempt are omitted from the per-domain report rather than treated as failed. The three tested domains with the lowest accuracy **below 80%** are highlighted for review; small-sample results should be interpreted cautiously.
- After submission, **Xem lại bài thi** opens a read-only answer review: navigate via previous/next or the question map, filter correct, incorrect, skipped, or all missed questions, and compare selected answers with the correct choices and explanations. This preserves shuffled option positions and also works with saved results.
- Saved exams, domain-specific practice and retrying incorrect questions reuse the same raw scoring model. Retry rounds are explicitly marked as practice rather than a pass/fail prediction; legacy attempts containing questions flagged for scope review are still scored overall but identified separately from official-domain statistics.
- The official Anthropic exam uses a **scaled score** and a pass mark of **720**. The conversion from raw percent correct is not public; the app **does not** manufacture a scaled score or claim to predict official pass/fail.

## Long-term memory statistics

Memory history is stored separately in `localStorage` under the existing key `ccprac.memory.v1`, shared across the four certificates but isolated by certificate and stable question ID. The key remains unchanged for safe in-place migration; its JSON payload is now version 3. One immutable event is recorded per checked learning answer and per nonempty submitted exam answer (partial multi-answer selections count as incorrect). Revealing answers, navigation, review, reload, and blank submitted answers do not create events. Existing saved sessions are not retroactively counted because their complete attempt history is unavailable.

- **Hay sai:** at least two incorrect answers and at least 50% incorrect overall.
- **Nhớ tốt:** at least three consecutive correct answers and at least 80% correct overall.
- **Hay quên:** previously mastered, then answered incorrectly; remains until mastery is regained.
- **Đã lâu chưa ôn:** currently mastered, but no answer for at least seven days.
- Other attempted questions are **Đang ghi nhớ**; unattempted questions are **Chưa luyện tập**.

A learning round is saved per certificate and resumed when returning from Home, switching certificates/modes, or reloading the page. Selections (including unchecked answers), checked results, question/option order, current position and retry round are preserved. Bank updates prune only missing IDs, keeping the round stable when the bank grows. Explicit reset, new round, and practice controls retain their existing semantics.

Use the memory filter in learning mode with domain and question count. A selected memory-filtered round remains stable even when its questions change status; changing the memory filter, choosing Lượt mới or resetting starts a fresh round, without deleting long-term statistics. Export/Import (Home only) exposes a text area for copying or pasting a full backup; file download/upload remains optional. The version-1 `claude-cert-practice-backup` envelope contains `memory` (unchanged compact V3 ledger), `sessions` keyed by certificate and mode, and `settings` (question language `lang`, optional interface language `uiLang`, and optional explanation preference `explanationLang`). It excludes question banks and unrelated storage keys. Import also accepts standalone V1/V2/V3 memory files, which only merge history. Full import always merges history and offers a default keep-local or explicit restore-backup policy for conflicting sessions/settings; absent source sessions never delete local ones. Pending journal events are included in history before replacing a session; exported pending events are deduplicated without mutating storage. All backup sections are validated before writes, with best-effort rollback for synchronous storage failures. Multi-key localStorage writes are not transactional or serialized across tabs. Exam timestamps are preserved, so elapsed time includes time away; an exam whose question IDs are no longer present falls back to the intro as before. Copy uses the Clipboard API when available and offers selected text for manual copying if denied. Both transfer paths use the same validator and merge logic with immutable event IDs; identical events are deduplicated, conflicting IDs or invalid files are rejected. V1 object-based, V2 grouped-tuple and V3 binary exports are accepted. Existing local V1/V2 data migrates automatically on read using a single atomic replacement; if that fails, the original data remains readable and migration can be retried. Full exports use minified JSON with a V3 memory payload. V3 uses a question dictionary and Base64 binary writer streams with unsigned varints, timestamp deltas and packed flags. New event IDs combine a random 128-bit writer per page runtime and a sequence; legacy IDs are retained exactly. See [Memory wire format](docs/memory-format.md). Storage still grows linearly with attempts, but with substantially less repetition; no history is discarded. The codec uses standard browser APIs available in Safari 15 and requires no runtime dependencies. Vitest checks the codec in Node using standard Web APIs; production browser smoke tests cover persistence and backup/restore in Chromium, Firefox and WebKit. Current WebKit is not a substitute for an actual Safari device test. No server synchronization or automatic cross-device transfer. A pending session journal makes reload recovery idempotent. Storage quota and import errors are surfaced. IDs no longer in the question bank are retained in the exported history but are not practice candidates.

Run `npm test -- tests/memory.test.ts` for memory rules, merging, storage recovery and backup regression checks.

## Architecture and development

TanStack Router owns browser routing and route loaders; Vite owns the static HTML entry and bundling; React owns every screen including Home, Backup, Learn, Exam setup/run/results/review, and confirmation dialogs. State is scoped to page hooks; timers and keyboard listeners use effect cleanup. Domain transitions, scoring and storage are independent of React. No imperative HTML screen rendering remains; only curated question-bank rich text is rendered as HTML. The question banks, algorithms, persistence, and wire formats remain unchanged. Tailwind v4 uses CSS-first configuration, Preflight and Vite's official plugin. All component, state, rich-text and responsive styling lives in JSX utilities; the only stylesheet contains theme tokens, global base, animation tokens and the named responsive breakpoints. Shared utility variants for buttons and segmented controls live in `src/features/practice/classes.ts`. Semantic class markers retained by regression tests are not CSS rules. Tailwind v4 targets Safari 16.4+, Chrome 111+ and Firefox 128+; older Safari 15 is not supported.

Run `npm test` for Vitest domain, architecture, and SSR component checks, or `npm run test:watch` during development. For full E2E and interactive debugging, follow the synthetic workspace instructions above, install browsers with `npx playwright install chromium firefox webkit`, and run `npm run test:e2e` (or `npm run test:e2e -- --project=webkit` for one engine). Use `npm run test:e2e:ui` only in a verified synthetic workspace. Real mode selects only smoke and corpus parity. CI builds with the project subpath and tests all three browser engines.

### React ecosystem

All React components are typed TSX. TanStack Router loaders dynamically import one hashed Vite chunk per certificate and cache immutable loader data. All routes render in the browser, so bank data is not serialized into HTML. No raw JSON banks are published. If a chunk fails to load after deployment, the route error screen offers a full-page reload. Bank values are passed explicitly to domain functions, without global registries. Shared shadcn/ui Radix Dialog, AlertDialog, Sheet and Select manage overlay interactions; Lucide provides icons; CVA, clsx and tailwind-merge compose Tailwind variants. Storage keys and the compact backup wire format are unchanged. Pure algorithm modules are deliberately independent of React.

### Code quality

Vite+ provides Oxlint and Oxfmt through the root `vite.config.ts`. Use `npm run check` before committing, `npm run lint:fix` for safe fixes, and `npm run format` to format code. `npm run lint` and `npm run format:check` check without writing files. Question banks, documentation, generated routes and dependency lockfiles are excluded from formatting to preserve their existing content and generation conventions. Native TypeScript 7 checking (`npm run typecheck`) and the existing production/regression tests remain separate CI gates.

### Testing

Vite+ bundles Vitest. The `tests/*.test.ts` suites cover domain behavior, question-bank invariants, architecture and actual React SSR output with independent named test cases. Vitest owns memory codec, storage transitions, filter rules, scoring and component output checks. Playwright E2E runs only production user journeys and browser-dependent smoke checks: learning, backup/restore, exam, routing, lazy chunks, cross-tab synchronization and compact/mobile interaction. Exhaustive layout and visual checks live separately in `tests/browser-ui/` and are opt-in via `npm run test:browser-ui` after building the site; they are not part of the critical E2E gate. Only verified synthetic E2E runs enable screenshots, traces and optional videos; CI uploads synthetic failure diagnostics and the controlled probe, never real-bank diagnostics. No legacy verify-script runners remain; `scripts/prepare-static.ts` is a build step, not a test runner.

All application modules, test suites and tooling scripts are TypeScript. Production code and tooling are checked with strict TypeScript (`allowJs: false`); Vitest and Playwright transpile test fixtures.

### Professional practice bank

CCAR-P uses the seven official November 2026 domains and a 63-question default. The source bank is not official; D1 has only nine questions, so capacity-aware sampling redistributes two slots. The 80% training goal remains unofficial. See [source audit](https://github.com/certp/questions/blob/main/docs/ccap-source.md).

Interface language is managed by i18next and react-i18next independently of the question language. The Home language selector changes interface text only; study and review expose the question language directly in the question header, while exam setup pins the question language. New exams pin the selected question language before starting the timer, and resume with that language even if the global preference changes. Existing question preferences remain stored under the original key and legacy bilingual preferences normalize to Vietnamese. The separate interface setting initially defaults to Vietnamese. Question stems and options follow the question language. Learning and post-submit review additionally support an explicit bilingual preference, rendering English first and Vietnamese below each stem and choice. The worker protocol stays single-locale: the protected reader requests English and Vietnamese descriptors, verifies choice keys, and renders two protected surfaces without requesting a second explanation. Bilingual preferences are backed up; legacy `both` continues to normalize to Vietnamese. Exam setup defaults to English when the study preference is bilingual. Explanations default to the interface language but can be independently overridden using the compact language selector in the revealed explanation header. The selector supports Follow interface and explicit available locales. Learning and review use a compact question language selector with single-locale and supported bilingual choices. Both selectors save their respective preferences without changing the interface language. Switching preserves the current question and answers, hides stale solution text while loading, and fetches only the selected solution pack. Checking an answer keeps existing question surfaces mounted until the revealed metadata arrives. The selected question pack loads first. The selected explanation-only pack loads when a solution is revealed or reviewed, regardless of whether the two locales match. No question content for the explanation locale is fetched unless the user also selects that question locale or bilingual display. Missing translations show a localized notice. Vietnamese-only explanations and tips are shown only when the explanation locale is Vietnamese; each worker request renders only one locale; the study reader requests a second protected rendition only in explicit bilingual mode.

### Consistent answer labels

Answer choices keep their displayed A/B/C/D labels even after grading. Authored explanation references from question bank v5 are resolved against the current displayed option order in both languages. The source IDs remain unchanged for grading and saved sessions; source choice labels are never shown as a separate UI annotation. Explicit groups are rendered as lists, and invalid references are not displayed.

### Protected visual rendering (Phase 4 draft)

React retains layout, navigation, controls and grading state. Production question reads return a presentation descriptor with no stem, choice text, explanations or tips. A Worker renders each requested section using OffscreenCanvas and transfers an RGBA pixel buffer; React draws it, clears the temporary buffer and releases old surfaces on unmount. Container width, device pixel ratio, typography and theme changes trigger reflow; selection alone does not. No implicit HTML fallback is provided. The engine still uses JavaScript for decryption and layout, so garbage collection is not secure memory zeroization. This is an anti-DOM-scraping prototype, not protection against screenshots, OCR, runtime interception or memory inspection. Rich HTML is converted to text runs (paragraphs, lists, inline styles, code and table cell separators); exact HTML/CSS fidelity and accessible text mode require separate review before release. The WASM parser clears its live buffers; JavaScript strings and other allocations cannot be guaranteed to be zeroized.

### Synthetic Markdown preview (experimental)

Only synthetic static builds replace Associate question 193 (`synthetic-ccao-0193`) with the multilingual Markdown fixture in `tests/markdown-poc/preview.md`. Its ID, domain, choice IDs and answer keys are unchanged. The deterministic source bank and aggregate provenance remain intact; the build compiler replaces exactly this record before encryption, and static verification checks the compiled record against the encrypted pack. Real builds skip the compiler.

The v8 compiled pack uses typed Markdown content (`format: markdown-v1`, `runs`, optional terminal `png`), not a tagged string inside HTML. Legacy HTML remains a string. The reader, worker and build verifier use the same contract; choice references are resolved in text runs, never in serialized JSON. The fixture defines shared metadata once in YAML frontmatter (`id`, `domain`, ordered `choiceIds`, `correctChoiceIds`). Each locale starts with `# en`, `# vi`, or `# ja`, separated by a top-level `---` Markdown thematic break. Within each locale, `## Question`, `## <choice ID>`, and `## Explanation` are ordered sections. The AST parser validates unique locales, mandatory English, matching choice IDs and valid shared answers. The preview subset reserves top-level thematic breaks for locale boundaries, not inline horizontal rules. Fenced code is not split. The compiler keeps separate locale packs, despite the single source file.

For a verified synthetic workspace, install the isolated preview compiler and Chromium before building:

```sh
npm install --prefix tests/markdown-poc --ignore-scripts --package-lock=false
npx playwright install chromium
```

Use the existing synthetic build commands. In the Vercel preview, open Associate learning mode, retain the original question order, select question 193, and check an answer to see the diagram. English, Vietnamese and Japanese are available. The diagram is a non-selectable image inside the protected explanation Canvas; the prose contains its accessible-in-copy description. The private source JSON schema remains v7; compiled language packs use v8. The synthetic Markdown question displays a Markdown format badge. Arbitrary Markdown blocks and source-repository migration are not included yet.

### Rust/WASM surface parser

Build the browser parser once after preparing the native CI tools:

```sh
rustup target add wasm32-unknown-unknown
cargo build --manifest-path tools/surface-parser/Cargo.toml --target wasm32-unknown-unknown --target-dir tools/ci/target --release --locked --offline
```

The question worker lazily initializes a separately hashed WASM asset before reading rendered/copy content. Rust parses UTF-16 rich text; JavaScript retains browser font metrics, grapheme segmentation, layout, Canvas rendering and Web Crypto. The parser has no third-party dependencies. CI compiles once and shares the WASM artifact with all browser jobs. The synthetic microbenchmark measures the complete host/WASM boundary; timing is informational, not a flaky gate. Test-only TypeScript reference verifies parity. Live WASM buffers are cleared after each call, not a guarantee against memory dumps.

The isolated browser profile (`npx playwright test --config playwright.surface-benchmark.config.ts`) uses only authored synthetic strings and the same renderer/parser source in a dedicated benchmark worker, not the deployed question worker. It reports cold WASM compile/instantiate, alternating warm TypeScript/WASM render medians, bridge stages, layout, draw, geometry, measure call counts and pixel readback. Stage timings are inclusive and must not be added together. No real corpus, pixel output or question strings are logged; no timing gate. The benchmark bundle is generated in memory and is not shipped in dist. Browser regression timing remains a separate CI step.

The renderer reuses locale segmenters and caches exact font/string measurements for a single render only (up to 2,048 entries, 256 UTF-16 code units per key). Font assignments are deduplicated and selection word ranges reuse the current word. Measurements are invalidated across Canvas resize/scale. The 12-surface timing benchmark retains four variants: TypeScript baseline, WASM baseline, WASM with metric cache (production), and TypeScript with metric cache. The 72-case visual matrix per browser retains exact pixel and geometry parity against the uncached renderer for eight typography/device profiles and four opacity/DPR profiles. Timing is informational; exact parity and fewer native measurements are required.

Readback experiments were retired: CPU-backed copy and horizontal cropping were not faster overall; alpha normalization did not qualify all WebKit cases. The adaptive readback policy passed only 160/162 eligible synthetic cases in run #726, so the readback hint and its experimental code were removed. Production retains standard synchronous readback. In the same run, the independent parser benchmark measured 32.76 ms TypeScript versus 39.89 ms WASM; WASM is retained for explicit live-buffer cleanup, not a demonstrated parser speedup.

Surface requests use a cancellation-aware FIFO queue. Production starts at eight in-flight surfaces, reduces to two after two cancellations within 50 ms, and recovers after four successful frame responses or 80 ms without cancellation. Same-turn dispatch is batched in a microtask; obsolete queued requests are dropped before decryption or render. Dispatched requests retain their slot until a response or cancellation acknowledgement; a watchdog resets the worker if acknowledgement is missing. Metadata, grading, presentation and explicit copy requests bypass the queue. No question content is retained by this policy and synchronous Canvas rendering is not interruptible.

The orchestration benchmark compares unlimited immediate dispatch, fixed limits 1/2/4/8 and the production adaptive policy across four repetitions of steady load, navigation (8 ms), locale (12 ms) and resize (16 ms) bursts, using five surfaces per generation. It shares transport, protocol, cancellation handler, WASM parser and renderer with production, simulates a 4 ms asynchronous bank read and paints detached main-thread canvases. It measures counts, final-generation latency, p95 surface and metadata latency, and elapsed time. In run #726 adaptive reduced elapsed time from 2493.7 ms to 2336.6 ms versus limit two while increasing discarded rendered frames from 51 to 116. Unlimited discarded 202 frames at 2200.8 ms. These sums are synthetic measurements across three browsers, not physical-device UI latency. All final frames and stable-load completion remain correctness gates; no private question content is logged.

Exam review scroll anchors once to the committed reading frame after surfaces settle and any native transition finishes. Pointer, wheel, touch or keyboard interaction cancels pending auto-scroll; language changes do not create new scroll intents. The scroll regression retains the original two-pixel tolerance.

### Markdown performance and protection (experimental)

Markdown-only render and copy requests skip loading the legacy HTML WASM parser. Explanation diagrams are validated before decoding (8 MiB encoded length, maximum dimension 8192 pixels, maximum 16,777,216 pixels), then drawn in the same worker canvas as text. A single synchronous readback replaces the previous text readback plus composition readback. The final surface pixel budget is unchanged. Bitmap handles and canvas backing stores are released in finally blocks; decoded PNG bytes and mutable decrypted compressed buffers are cleared. This is best-effort cleanup, not a guarantee against memory inspection. The static verifier also rejects raw Markdown files and plaintext diagram bytes. The isolated synthetic browser spike reports five measured samples after warm-up, readback bytes, shape and selection-geometry parity; it checks deterministic invariants but does not impose a wall-clock speedup threshold. Review the synthetic screenshot and performance JSON artifacts from the Markdown Canvas spike workflow.

### SVG-first compatibility experiment

The isolated `tests/markdown-poc/svg-experiment` compares native Worker `createImageBitmap(SVG Blob)`, Canvg direct Canvas rendering and resvg WASM raw RGBA output on the same synthetic English, Vietnamese and Japanese flowcharts at DPR 1 and 2. The experiment converts the pinned generator's theme variables to fixed presentation colors and removes font imports in Node, without opening a browser for SVG compilation. The existing Chromium PNG rasterization is used only as the experiment's reference. Candidate libraries and local test fonts are not shipped in the application. Reports contain candidate errors, pixel differences, dark-ink recall/precision, elapsed times, and source, compressed and runtime asset sizes. Candidate errors are recorded, not hidden or treated as successful rendering; the PNG control and Canvas-only output must pass. Review screenshots for localized glyph fidelity before selecting a candidate. The existing PNG pack and deployment pipeline remain unchanged pending this evaluation. The normalizer accepts only the pinned generator's synthetic flowchart subset; it is not a general SVG sanitizer.

### Protected SVG integration (synthetic only)

The v8 draft contract now carries `diagram: { svg, width, height }` instead of PNG. The Node preview compiler normalizes and validates the self-contained flowchart SVG using the pinned beautiful-mermaid generator; no browser launch or PNG rasterization is needed for the preview build. The synthetic Worker lazily imports a separate Canvg renderer, validates bounded XML again, blocks external images/network, rasterizes at the requested DPR into an ephemeral offscreen layer, composes with text and performs one final pixel readback. The layer is released after use. The original PNG pipeline survives only in comparison tests. Real-bank builds remain HTML-only and must not contain the candidate renderer chunk. The existing 100 KB worker entry budget remains; the separate synthetic renderer has a provisional 350 KB raw JS budget, subject to measured bundle review. The synthetic renderer is installed from the existing isolated preview manifest (not the root production lockfile); promote to a locked production dependency before enabling real Markdown banks. The flowchart allowlist is intentionally narrow; SVG labels are not selectable and GC-managed plaintext cannot be guaranteed erased.

### Markdown migration readiness (Phase 5a/5b)

The isolated Node Markdown compiler now handles headings, hard line breaks, nested and ordered lists, basic GFM tables and fenced code in addition to existing inline styling. Tables are protected text rows, not responsive column grids; nested list wrapping is not hanging-indent layout. Unsupported constructs (including raw HTML, images, link destinations, strikethrough, task lists and table alignment) fail closed. The migration audit uses rehype/remark AST conversion, independently parses the generated Markdown back into HTML structure, and compares supported tags, attributes, text, and choice references. A candidate includes the exact source SHA-256 and a semantic fingerprint. No authored source file, answer key, locale, tip, quality flag, integrity baseline or VERSION is changed. CI reads the private bank through the existing restricted diagnostic lane and prints aggregate readiness counts only; blockers are expected during this discovery phase. Run the audit locally in a trusted checkout to obtain counts, never publish candidate Markdown or field-level diagnostics. A ready count is not authorization to migrate or proof of visual parity. Phase 5c requires review of blocked constructs, an explicit source format and integrity-baseline migration, dependency locking and browser layout validation before changing real records.

### AI-assisted format migration

The private question repository defines the question-markdown-migrator skill. AI authors candidate Markdown fragments; the deterministic converter is optional. The independent `validateMigrationCandidate` checks supplied Markdown without regenerating it. `node tests/markdown-poc/validate-candidate.ts ORIGINAL_JSON CANDIDATE_JSON` checks all localized fields, exact metadata, choice order, answer keys, tips and sparse locale coverage; it prints counts only. Install the isolated spike dependencies first. Keep the candidate outside tracked source and build directories. Synthetic CI verifies a manually authored bilingual candidate and rejects modified metadata and prose. Existing production source, English baseline and deployment behavior remain unchanged.

### Multilingual Markdown source v1 (Phase 5b)

The AI-authored pilot now uses native `.md` documents in the private questions migration directory. The AST reader extracts exact field slices; YAML stores shared metadata and localized tips. Sparse question and explanation locales are independent. Run `node tests/markdown-poc/validate-candidate.ts ORIGINAL_JSON CANDIDATE_MD` for a private local check. CI checks every staged document against its pinned unchanged HTML record. Production reads the original v7 JSON records in this phase; the English fingerprint gate remains unchanged. The synthetic tests cover the source contract without requiring the private submodule.

### Private Markdown build pilot (Phase 5c)

Set `QUESTION_MARKDOWN_PILOT=1` only in a trusted real-bank workspace after installing the isolated Markdown compiler dependencies documented above. The private CI build sets this flag and validates the three native Markdown documents against the current original records before compiling in memory into v8 text runs. The static verifier reconstructs the same expected typed records, compares decrypted records, and checks for plaintext leakage. Private smoke tests exercise all three records without screenshots, traces or videos. Public Vercel previews remain synthetic; normal deployment builds and development remain on HTML until the pilot is approved. No source migration or English baseline change occurs yet. This temporary pilot uses the isolated dependency installation, not a production lockfile; production dependency locking remains a release prerequisite.
