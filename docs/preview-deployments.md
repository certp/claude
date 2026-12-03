# Vercel PR previews

Production stays on GitHub Pages. GitHub Actions builds the private bank and sends only verified static output to Vercel. Trusted same-repository PRs can publish a protected preview after version and verification checks pass, independently of browser E2E. No Vercel Git integration or private submodule access is needed.

## One-time setup

1. Create a dedicated empty Vercel project (no Git connection). If necessary create it using the Vercel CLI project add command. Never deploy production content to it.
2. In project Settings → Deployment Protection enable Vercel Authentication (Standard Protection or stronger). Restrict access to trusted reviewers. Do not enable public sharing or bypass links.
3. Add GitHub Actions secrets VERCEL_TOKEN, VERCEL_ORG_ID and VERCEL_PROJECT_ID. Obtain the IDs from project settings or the local .vercel/project.json after linking. Use a token scoped to the appropriate account/team.
4. In GitHub repository Settings → Environments, create the fixed environment `Preview`. Enable Required reviewers and select the authorized reviewer(s). Disable administrator bypass if appropriate. Required reviewers must be supported by the repository plan and visibility; without this rule the deployment is not manually gated.
5. Push a commit or rerun the PR workflow. In Actions, choose Review deployments, select `Preview`, and approve. Open the URL in the PR deployment timeline or workflow summary after deployment succeeds. Browser E2E runs independently. Do not configure the preview deployment job as a required merge check.

## GitHub deployment tracking

The fixed `Preview` environment remains the approval gate and retains its existing secrets and reviewer configuration. Its workflow job uses `deployment: false` to avoid creating a shared deployment record. After Vercel returns a ready preview, the same approved job creates a GitHub deployment for the actual PR head in `preview-pr-<number>`, records the URL, and verifies the persisted deployment and status. GitHub automatically marks older successful deployments in that PR environment inactive; closed-PR reconciliation explicitly marks its remaining records inactive. The records remain available as history. No per-PR reviewer setup or environment deletion permission is needed. GitHub App custom protection rules (as distinct from required reviewers) are incompatible with `deployment: false`.

## Behavior and tradeoffs

The deployment URL is allocated by Vercel after upload. Preview builds therefore deliberately omit origin binding; production retains its existing binding. Encryption, worker isolation and plaintext verification are unchanged. Authentication is managed in Vercel settings and is not checked by CI. The first deployment is a harmless production placeholder; subsequent deployments target preview.

Each deployment gets a distinct origin and browser storage. An approved deployment creates a new URL, so preview progress does not carry over automatically. Production data and version polling are unaffected. After a successful preview deployment, CI removes older deployments tagged with that PR number. Closing or merging a PR removes all its tagged previews. The production placeholder is excluded. Cleanup after publication runs in the deployment job; closed-PR reconciliation independently rechecks PR state before deletion. A reconciliation job scans all tagged deployments on every main push, every six hours, and manual workflow runs on main. It removes previews of already closed or merged PRs, including #98, without needing a PR number. Scheduled runs do not build or deploy the application. Run the Preview lifecycle workflow manually to reconcile all closed PRs. The token must have deployment deletion permission. Failed cleanup can be rerun; deployments without matching metadata are not removed.

## First deployment acceptance

Verify signed-out access to the preview and direct asset/bank URLs is denied, authorized login works, practice routes refresh, questions load, the preview footer appears, and production progress/version remain unchanged. Verify the PR timeline shows the correct preview URL and head SHA, a new commit creates a separate preview after approval, two open PRs have independent active deployment records, and closed PR deployment records become inactive. Delete old previews and confirm they are inaccessible. Do not merge until the live checks succeed. Missing secrets fail the deployment job.
