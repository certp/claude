# Vercel PR previews

Production stays on GitHub Pages. GitHub Actions builds the private bank and sends only verified static output to Vercel. Trusted same-repository PRs can publish a protected preview after version and verification checks pass, independently of browser E2E. No Vercel Git integration or private submodule access is needed.

## One-time setup

1. Create a dedicated empty Vercel project (no Git connection). If necessary create it using the Vercel CLI project add command. Never deploy production content to it.
2. In project Settings → Deployment Protection enable Vercel Authentication (Standard Protection or stronger). Restrict access to trusted reviewers. Do not enable public sharing or bypass links.
3. Add GitHub Actions secrets VERCEL_TOKEN, VERCEL_ORG_ID and VERCEL_PROJECT_ID. Obtain the IDs from project settings or the local .vercel/project.json after linking. Use a token scoped to the appropriate account/team.
4. Push a commit or rerun the PR workflow. Open the URL from the GitHub deployment or workflow summary after version and verification checks pass; browser E2E runs independently and remains a merge gate.

## Behavior and tradeoffs

The deployment URL is allocated by Vercel after upload. Preview builds therefore deliberately omit origin binding; production retains its existing binding. Encryption, worker isolation and plaintext verification are unchanged. Authentication is mandatory and checked before and after upload, but cannot prevent an authorized browser from copying content. If protection fails after upload the workflow attempts to remove the deployment; verify removal manually if that fails.

Each deployment gets a distinct origin and browser storage. A new commit creates a new URL, so preview progress does not carry over automatically. Production data and version polling are unaffected. Old previews remain protected; remove them in the Vercel dashboard after review or configure deployment retention where available. There is no automated deletion on PR closure in this implementation.

## First deployment acceptance

Verify signed-out access to the preview and direct asset/bank URLs is denied, authorized login works, practice routes refresh, questions load, the preview strip appears, and production progress/version remain unchanged. Verify a new commit creates a separate preview. Delete old previews and confirm they are inaccessible. Do not merge until the live checks succeed. Missing secrets fail the deployment job.
