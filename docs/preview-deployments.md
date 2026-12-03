# Vercel PR previews

Production stays on GitHub Pages. GitHub Actions builds four real banks from the pinned private checkout and adds one independent, deterministic synthetic test bank. Only sealed mixed static output is sent to Vercel. Mixed previews have the same restricted diagnostics as real-bank builds. Trusted same-repository PRs can publish a protected preview after changelog and verification checks pass, independently of browser E2E. No Vercel Git integration or private submodule access is needed.

## One-time setup

1. Create a dedicated empty Vercel project (no Git connection). If necessary create it using the Vercel CLI project add command. Never deploy production content to it.
2. In project Settings → Deployment Protection enable Vercel Authentication (Standard Protection or stronger). Restrict access to trusted reviewers. Do not enable public sharing or bypass links.
3. Add GitHub Actions secrets VERCEL_TOKEN, VERCEL_ORG_ID and VERCEL_PROJECT_ID. Obtain the IDs from project settings or the local .vercel/project.json after linking. Use a token scoped to the appropriate account/team.
4. In GitHub repository Settings → Environments, create the fixed environment `preview`. Enable Required reviewers and select the authorized reviewer(s). Disable administrator bypass if appropriate. Required reviewers must be supported by the repository plan and visibility; without this rule the deployment is not manually gated.
5. Push a commit or rerun the PR workflow. In Actions, choose Review deployments, select `preview`, and approve. Open the URL after deployment succeeds. Browser E2E runs independently. Do not configure the preview deployment job as a required merge check.

## Behavior and tradeoffs

The deployment URL is allocated by Vercel after upload. Preview builds therefore deliberately omit origin binding; production retains its existing binding. Encryption, worker isolation and plaintext verification are unchanged. Synthetic IDs and content are stable across builds of the same generator; encryption and build IDs vary. Preview URLs and browser storage are independent. CI checks Vercel Authentication before building and before deployment. After deployment, unauthenticated requests to the home page and a real encrypted bank asset must be denied, otherwise the deployment is removed. Authorized access and all five tracks still require live verification. The first deployment is a harmless production placeholder; subsequent deployments target preview.

Each deployment gets a distinct origin and browser storage. An approved deployment creates a new URL, so preview progress does not carry over automatically. Production data and version polling are unaffected. After a successful preview deployment, CI removes older deployments tagged with that PR number. Closing or merging a PR removes all its tagged previews. The production placeholder is excluded. Cleanup after publication runs in the deployment job; closed-PR reconciliation independently rechecks PR state before deletion. A reconciliation job scans all tagged deployments on every main push, every six hours, and manual workflow runs on main. It removes previews of already closed or merged PRs, including #98, without needing a PR number. Scheduled runs do not build or deploy the application. Run the Preview lifecycle workflow manually to reconcile all closed PRs. The token must have deployment deletion permission. Failed cleanup can be rerun; deployments without matching metadata are not removed.

## First deployment acceptance

Verify signed-out access to the preview and direct asset/bank URLs is denied, authorized login works, practice routes refresh, all four real banks and the fifth synthetic test bank load, the preview footer appears, and production progress/version remain unchanged. Verify a new commit creates a separate preview. Delete old previews and confirm they are inaccessible. Do not merge until the live checks succeed. Missing secrets fail the deployment job.
