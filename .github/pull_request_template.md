## Summary

## Changelog / release

- [ ] Normal PR: use a Conventional Commit title and add a matching `changelog/<patch|minor|major>-<name>.md` fragment using `- [#<actual PR number>] <summary>`; leave VERSION unchanged. If needed, open as draft and finalize the prefix before marking ready.
- [ ] Release PR (instead): run `cargo run --manifest-path tools/ci/Cargo.toml --release --locked --offline -- prepare auto` to compute VERSION and aggregate all pending entries into CHANGELOG.md.
- Breaking changes must use `!` in the PR title.

## Verification

- [ ] Relevant tests and CI checks pass.
- [ ] UI changes follow DESIGN.md; update it if design rules change (or not applicable).
