# Pending release notes

Every non-release PR uses a Conventional Commit title and adds a unique lowercase kebab-case `<patch|minor|major>-<name>.md` file here with exactly one nonempty Markdown bullet (for example, `minor-exam-navigation.md` containing `- Improve exam navigation.`). Use `major` for titles with `!`, `minor` for `feat:` (including scopes), and `patch` for other allowed types. Do not modify entries from earlier merged PRs. The release preparation command uses the highest pending bump and consumes these entries into `CHANGELOG.md`. Do not include private question content.
