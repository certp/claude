# Pull request preview deployments

Production remains on GitHub Pages. Trusted same-repository PRs get a separate, stable HTTPS origin at `https://pr-<number>.<project>.pages.dev` after version verification, lint, typecheck, unit tests and all browser E2E checks pass. Draft PRs are included. The build uses the private question-bank pipeline with a new origin binding; only the verified static distribution is uploaded. Never open the immutable hash deployment URL for studying: the question bank is bound to the stable PR alias. Browser storage and version polling are independent for each PR and production. Preview data is disposable; do not import your only copy of production progress.

## One-time setup (administrator)

1. In Cloudflare Workers & Pages, create a **Direct Upload** Pages project reserved for previews. Choose a globally available project name. Set its production branch to `unused-production`; never deploy real content to that branch. Do not configure a custom domain or connect the Git repository. If a placeholder production upload is needed to create the project, use only an empty harmless HTML page.
2. Enable the Pages **Access policy** and configure Cloudflare Zero Trust Access for the wildcard preview hostname `*.<project>.pages.dev`. Allow only named reviewers; do not use public or bypass policies. Protect the project apex separately if desired; it must never hold question data. Deploy a harmless, non-question HTML page to branch `pr-access-probe` using Wrangler. Confirm in a signed-out browser that its branch alias AND hash deployment URL both require authentication. Verify authorized login works. Keep the probe deployment as a permanent preflight. The CI requires an unauthenticated redirect to the standard Cloudflare Access login domain; a custom Access login domain is not supported without adapting the check.
3. Create an account-scoped API token with Cloudflare Pages Edit for this account (prefer a dedicated account where possible). Do not use a global API key. In GitHub Settings → Secrets and variables → Actions, add secret `CLOUDFLARE_PREVIEW_TOKEN` and repository variables `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_PREVIEW_PROJECT`. The existing `QUESTION_BANK_TOKEN` is used only for build checkout. The upload job has no checkout of PR source or private bank.
4. Only after verifying Access, set repository variable `PREVIEW_ENABLED=true`. Leave it unset until then. Keep Access enabled whenever any preview deployment exists. Treat same-repository PR authors as trusted, as existing private-bank CI already does. Never use pull_request_target or expose tokens to forks. Cloudflare Access is not DRM; authorized browsers can still recover delivered data.
5. Re-run a trusted open PR's verification workflow, then open its deployment URL from the GitHub PR environment or workflow summary. Only merge after reviewing the preview. The production deploy workflow is unchanged.

## Acceptance checks (first live preview)

- Confirm signed-out requests to the PR alias and immutable deployment URL, including direct asset and bank URLs, require authentication; authorized users can load the site and a question.
- Verify home and direct practice routes, hard refresh, language switching, exam and learning flows on desktop and mobile.
- Verify the PR strip and that production has no strip. Create learning progress in the preview; confirm production and a second PR do not see it.
- Push a new commit, check that the same PR hostname serves the new build and version polling detects it. Confirm production version did not change.
- Close an unmerged test PR, verify all of its preview deployments and aliases are deleted; another PR and the probe remain available. Reopen and verify it rebuilds. Closing or merging runs cleanup; rerun a failed cleanup before disabling the integration.
- If Access preflight or the post-upload check fails, stop review and investigate immediately; the latter detects a configuration failure but does not undo an already-created deployment. Delete that deployment and verify wildcard Access before retrying.

## Operational details

Verification runs for a single PR are serialized, including close events, to avoid a late upload after cleanup. Intermediate pending runs can be superseded by GitHub concurrency. The deploy job checks the current PR head and state; cleanup checks the current closed state. The Cloudflare project must be direct-upload and use the reserved production branch. Cleanup collects paginated IDs and force-deletes only matching preview deployments (including active aliases). It never deletes production or the probe. If disabling previews permanently, close/clean open PRs and confirm the project contains no question deployments first. No automated cleanup runs while PREVIEW_ENABLED is disabled.

Preview jobs are intentionally skipped until setup; this is not evidence of a successful live deployment. If a provider outage blocks deployment, regular CI remains independently visible. Production and preview have distinct build origins; there is no production deployment from a PR. GitHub may retain deployment metadata after assets are deleted.
