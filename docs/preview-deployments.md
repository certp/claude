# Vercel PR previews

Production stays on GitHub Pages. GitHub Actions builds the private bank and sends only verified static output to Vercel. Trusted same-repository PRs can publish a protected preview after version and verification checks pass, independently of browser E2E. No Vercel Git integration or private submodule access is needed.

## One-time setup

1. Create a dedicated empty Vercel project (no Git connection). If necessary create it using the Vercel CLI project add command. Never deploy production content to it.
2. In project Settings → Deployment Protection enable Vercel Authentication (Standard Protection or stronger). Restrict access to trusted reviewers. Do not enable public sharing or bypass links.
3. Add GitHub Actions secrets VERCEL_TOKEN, VERCEL_ORG_ID and VERCEL_PROJECT_ID. Obtain the IDs from project settings or the local .vercel/project.json after linking. Use a token scoped to the appropriate account/team.
4. Push a commit or rerun the PR workflow. Open the URL from the GitHub deployment or workflow summary after version and verification checks pass; browser E2E runs independently and remains a merge gate.

## Behavior and tradeoffs

The deployment URL is allocated by Vercel after upload. Preview builds therefore deliberately omit origin binding; production retains its existing binding. Encryption, worker isolation and plaintext verification are unchanged. Authentication is managed in Vercel settings and is not checked by CI. The first deployment is a harmless production placeholder; subsequent deployments target preview.

Each deployment gets a distinct origin and browser storage. A new commit creates a new URL, so preview progress does not carry over automatically. Production data and version polling are unaffected. After a successful preview deployment, CI removes older deployments tagged with that PR number. Closing or merging a PR removes all its tagged previews. The production placeholder is excluded. Cleanup is serialized with the PR workflow and rechecks the current PR state before deletion. A reconciliation job scans all tagged deployments on every main push, every six hours, and manual workflow runs on main. It removes previews of already closed or merged PRs, including #98, without needing a PR number. Scheduled runs do not build or deploy the application. Manual targeted cleanup remains available. The token must have deployment deletion permission. Failed cleanup can be rerun; deployments without matching metadata are not removed.

## First deployment acceptance

Verify signed-out access to the preview and direct asset/bank URLs is denied, authorized login works, practice routes refresh, questions load, the preview footer appears, and production progress/version remain unchanged. Verify a new commit creates a separate preview. Delete old previews and confirm they are inaccessible. Do not merge until the live checks succeed. Missing secrets fail the deployment job.
