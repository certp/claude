use std::{
    env, fs,
    process::{Command, ExitCode},
};

type Result<T> = std::result::Result<T, String>;

fn require(ok: bool, message: impl Into<String>) -> Result<()> {
    if ok { Ok(()) } else { Err(message.into()) }
}

fn git(args: &[&str]) -> Result<String> {
    let output = Command::new("git")
        .args(args)
        .output()
        .map_err(|e| e.to_string())?;
    require(
        output.status.success(),
        format!("Git command failed: {}", args[0]),
    )?;
    String::from_utf8(output.stdout).map_err(|e| e.to_string())
}

fn read(path: &str) -> Result<String> {
    fs::read_to_string(path).map_err(|e| format!("{path}: {e}"))
}

fn show(reference: &str, path: &str) -> Result<String> {
    git(&["show", &format!("{reference}:{path}")])
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord)]
enum Bump {
    Patch,
    Minor,
    Major,
}

fn decimal(s: &str) -> bool {
    !s.is_empty() && s.bytes().all(|b| b.is_ascii_digit()) && (s == "0" || !s.starts_with('0'))
}

fn version(s: &str) -> Result<[&str; 3]> {
    let mut parts = s.split('.');
    let (Some(major), Some(minor), Some(patch), None) =
        (parts.next(), parts.next(), parts.next(), parts.next())
    else {
        return Err("Invalid stable VERSION".into());
    };
    let parts = [major, minor, patch];
    require(parts.iter().all(|s| decimal(s)), "Invalid stable VERSION")?;
    Ok(parts)
}

// Increment decimal strings instead of imposing a machine-integer limit on SemVer.
fn increment(s: &str) -> String {
    let mut digits = s.as_bytes().to_vec();
    for digit in digits.iter_mut().rev() {
        if *digit != b'9' {
            *digit += 1;
            return String::from_utf8(digits).expect("decimal digits");
        }
        *digit = b'0';
    }
    digits.insert(0, b'1');
    String::from_utf8(digits).expect("decimal digits")
}

fn bump_from_title(title: &str) -> Result<Bump> {
    let invalid = "Use a Conventional Commit title, with ! for breaking changes";
    require(!title.contains(['\r', '\n']), invalid)?;
    let end = title.find(['(', '!', ':']).ok_or(invalid)?;
    let kind = &title[..end];
    require(
        matches!(
            kind,
            "build"
                | "chore"
                | "ci"
                | "docs"
                | "feat"
                | "fix"
                | "perf"
                | "refactor"
                | "revert"
                | "style"
                | "test"
        ),
        invalid,
    )?;
    let mut rest = &title[end..];
    if let Some(scope) = rest.strip_prefix('(') {
        let (scope, suffix) = scope.split_once(')').ok_or(invalid)?;
        require(!scope.is_empty() && !scope.contains('('), invalid)?;
        rest = suffix;
    }
    let breaking = rest.starts_with('!');
    if breaking {
        rest = &rest[1..];
    }
    let summary = rest.strip_prefix(": ").ok_or(invalid)?;
    require(
        summary
            .chars()
            .next()
            .is_some_and(|c| !c.is_whitespace() && c != '\u{feff}'),
        invalid,
    )?;
    Ok(if breaking {
        Bump::Major
    } else if kind == "feat" {
        Bump::Minor
    } else {
        Bump::Patch
    })
}

fn valid_name(name: &str) -> bool {
    let mut bytes = name.bytes();
    let alnum = |b: u8| b.is_ascii_lowercase() || b.is_ascii_digit();
    bytes.next().is_some_and(alnum) && bytes.all(|b| alnum(b) || b == b'-')
}

fn fragment(path: &str) -> bool {
    path.strip_prefix("changelog/")
        .and_then(|s| s.strip_suffix(".md"))
        .is_some_and(valid_name)
}

fn fragment_bump(path: &str, legacy: bool) -> Result<Bump> {
    if let Some(name) = path
        .strip_prefix("changelog/")
        .and_then(|s| s.strip_suffix(".md"))
        && let Some((kind, suffix)) = name.split_once('-')
        && valid_name(suffix)
    {
        match kind {
            "patch" => return Ok(Bump::Patch),
            "minor" => return Ok(Bump::Minor),
            "major" => return Ok(Bump::Major),
            _ => {}
        }
    }
    if legacy {
        match path {
            "changelog/canvas-text-selection.md"
            | "changelog/responsive-reading-workspace.md"
            | "changelog/synthetic-question-bank.md" => return Ok(Bump::Minor),
            "changelog/question-sync-127fdbf34295a60a1e4aafa6a846278ecd55a8ca.md"
            | "changelog/release-policy.md"
            | "changelog/supersede-stale-deployment-approvals.md" => return Ok(Bump::Patch),
            _ => {}
        }
    }
    Err(format!(
        "Use changelog/<patch|minor|major>-<name>.md: {path}"
    ))
}

fn next_version(previous: &str, pending: &[String]) -> Result<String> {
    let [major, minor, patch] = version(previous)?;
    require(
        !pending.is_empty(),
        "A release requires pending changelog entries",
    )?;
    let bump = pending.iter().try_fold(Bump::Patch, |bump, path| {
        Ok::<_, String>(bump.max(fragment_bump(path, true)?))
    })?;
    Ok(match bump {
        Bump::Major => format!("{}.0.0", increment(major)),
        Bump::Minor => format!("{major}.{}.0", increment(minor)),
        Bump::Patch => format!("{major}.{minor}.{}", increment(patch)),
    })
}

fn fragments(reference: &str) -> Result<Vec<String>> {
    Ok(
        git(&["ls-tree", "-r", "--name-only", reference, "--", "changelog"])?
            .lines()
            .filter(|s| fragment(s))
            .map(str::to_owned)
            .collect(),
    )
}

fn pending_files() -> Result<Vec<String>> {
    let mut paths = Vec::new();
    for entry in fs::read_dir("changelog").map_err(|e| e.to_string())? {
        let entry = entry.map_err(|e| e.to_string())?;
        if let Some(name) = entry.file_name().to_str() {
            let path = format!("changelog/{name}");
            if fragment(&path) {
                paths.push(path);
            }
        }
    }
    paths.sort_unstable();
    Ok(paths)
}

fn trim(value: &str) -> &str {
    value.trim_matches(|c: char| c.is_whitespace() || c == '\u{feff}')
}

fn note(content: &str) -> Result<String> {
    let value = trim(content);
    require(
        value
            .strip_prefix("- ")
            .is_some_and(|s| !s.is_empty() && !s.contains(['\r', '\n'])),
        "Changelog fragment must contain one nonempty bullet",
    )?;
    Ok(value.to_owned())
}

fn release_changelog(previous: &str, version: &str, notes: &[String]) -> Result<String> {
    require(
        !notes.is_empty(),
        "A release requires pending changelog entries",
    )?;
    let history = previous
        .strip_prefix("# Changelog\n")
        .ok_or("Invalid CHANGELOG.md header")?;
    Ok(format!(
        "# Changelog\n\n## {version}\n\n{}\n{history}",
        notes.join("\n")
    ))
}

fn check(base: &str, head: &str) -> Result<()> {
    for sha in [base, head] {
        require(
            sha.len() == 40
                && sha
                    .bytes()
                    .all(|b| b.is_ascii_digit() || (b'a'..=b'f').contains(&b)),
            "Invalid commit SHA",
        )?;
    }
    let before_raw = show(base, "VERSION")?;
    let after_raw = show(head, "VERSION")?;
    let before = trim(&before_raw);
    let after = trim(&after_raw);
    version(before)?;
    version(after)?;
    let diff = git(&["diff", "--name-only", "--no-renames", base, head])?;
    let changed: Vec<_> = diff.lines().collect();
    let pending = fragments(base)?;
    if before == after {
        let has_history = !git(&["ls-tree", "--name-only", base, "--", "CHANGELOG.md"])?
            .trim()
            .is_empty();
        require(
            !has_history || !changed.contains(&"CHANGELOG.md"),
            "Only release PRs may edit CHANGELOG.md",
        )?;
        for path in &pending {
            require(
                !changed.contains(&path.as_str()),
                format!("Do not edit or delete an existing changelog entry: {path}"),
            )?;
        }
        let entries: Vec<_> = changed
            .into_iter()
            .filter(|p| p.starts_with("changelog/") && *p != "changelog/README.md")
            .collect();
        require(
            !entries.is_empty(),
            "Add a changelog/<unique-name>.md entry",
        )?;
        let number = env::var("PR_NUMBER").unwrap_or_default();
        require(
            decimal(&number) && number != "0",
            "PR_NUMBER must be the actual PR number",
        )?;
        let expected = env::var("PR_TITLE")
            .ok()
            .map(|s| bump_from_title(&s))
            .transpose()?;
        for path in entries {
            let bump = fragment_bump(path, false)?;
            require(
                expected.is_none_or(|e| e == bump),
                format!("Changelog bump must match PR title: {path}"),
            )?;
            let value = note(&show(head, path)?)?;
            let prefix = format!("- [#{number}] ");
            require(
                value.strip_prefix(prefix.as_str()).is_some_and(|summary| {
                    !trim(summary).is_empty() && !trim(summary).starts_with("[#")
                }),
                format!("Changelog entry must begin with {prefix}and a summary: {path}"),
            )?;
        }
        return Ok(());
    }
    require(
        after == next_version(before, &pending)?,
        "VERSION must match the required bump",
    )?;
    require(
        changed.iter().all(|p| {
            *p == "VERSION" || *p == "CHANGELOG.md" || pending.iter().any(|s| s.as_str() == *p)
        }),
        "Release PRs may only change VERSION, CHANGELOG.md and consume pending changelog entries",
    )?;
    require(
        fragments(head)?.is_empty(),
        "Release PR must consume every pending changelog entry",
    )?;
    let notes = pending
        .iter()
        .map(|path| note(&show(base, path)?))
        .collect::<Result<Vec<_>>>()?;
    require(
        show(head, "CHANGELOG.md")?
            == release_changelog(&show(base, "CHANGELOG.md")?, after, &notes)?,
        "Release changelog must contain all pending entries and preserve release history",
    )
}

fn prepare(requested: &str) -> Result<()> {
    let pending = pending_files()?;
    let next = next_version(trim(&read("VERSION")?), &pending)?;
    require(
        requested == "auto" || requested == next,
        format!("Expected VERSION {next}"),
    )?;
    let notes = pending
        .iter()
        .map(|path| note(&read(path)?))
        .collect::<Result<Vec<_>>>()?;
    let changelog = release_changelog(&read("CHANGELOG.md")?, &next, &notes)?;
    fs::write("CHANGELOG.md", changelog).map_err(|e| e.to_string())?;
    fs::write("VERSION", format!("{next}\n")).map_err(|e| e.to_string())?;
    for path in pending {
        fs::remove_file(path).map_err(|e| e.to_string())?;
    }
    Ok(())
}

fn run() -> Result<()> {
    let args: Vec<_> = env::args().skip(1).collect();
    match args.as_slice() {
        [command] if command == "next" => {
            println!(
                "{}",
                next_version(trim(&read("VERSION")?), &pending_files()?)?
            );
            Ok(())
        }
        [command] if command == "prepare" => prepare("auto"),
        [command, requested] if command == "prepare" => prepare(requested),
        [command, base, head] if command == "check" => check(base, head),
        _ => Err(
            "Usage: release-policy check <base SHA> <head SHA> | next | prepare [auto|version]"
                .into(),
        ),
    }
}

fn main() -> ExitCode {
    match run() {
        Ok(()) => ExitCode::SUCCESS,
        Err(message) => {
            eprintln!("{message}");
            ExitCode::FAILURE
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn title_rules() {
        assert_eq!(
            bump_from_title("feat(ui): add navigation").unwrap(),
            Bump::Minor
        );
        assert_eq!(
            bump_from_title("fix!: change saved data").unwrap(),
            Bump::Major
        );
        assert_eq!(
            bump_from_title("feat(api)!: remove endpoint").unwrap(),
            Bump::Major
        );
        for kind in [
            "fix", "perf", "refactor", "docs", "ci", "chore", "build", "style", "test", "revert",
        ] {
            assert_eq!(
                bump_from_title(&format!("{kind}: update")).unwrap(),
                Bump::Patch
            );
        }
        for invalid in [
            "update UI",
            "feature: add UI",
            "fix:",
            "fix:  update",
            "Fix: update",
            "fix(): empty",
            "fix(a(b)): nested",
            "fix: line\nbreak",
        ] {
            assert!(bump_from_title(invalid).is_err());
        }
    }

    #[test]
    fn bump_rules() {
        let next = |v: &str, paths: &[&str]| {
            next_version(v, &paths.iter().map(|s| s.to_string()).collect::<Vec<_>>())
        };
        let patch = "changelog/patch-fix.md";
        let minor = "changelog/minor-feature.md";
        let major = "changelog/major-breaking.md";
        assert_eq!(next("0.9.1", &[patch]).unwrap(), "0.9.2");
        assert_eq!(next("0.9.1", &[minor, patch]).unwrap(), "0.10.0");
        assert_eq!(next("0.9.1", &[patch, major, minor]).unwrap(), "1.0.0");
        assert_eq!(next("2.3.4", &[major]).unwrap(), "3.0.0");
        assert_eq!(
            next("0.0.9999999999999999999999999999999", &[patch]).unwrap(),
            "0.0.10000000000000000000000000000000"
        );
        for invalid in ["v0.9.1", "00.9.1", "0.9", "0.9.1.2", "0.9."] {
            assert!(next(invalid, &[patch]).is_err());
        }
        assert!(next("0.9.1", &[]).is_err());
        let old = "changelog/canvas-text-selection.md";
        assert_eq!(fragment_bump(old, true).unwrap(), Bump::Minor);
        assert!(fragment_bump(old, false).is_err());
        assert!(fragment_bump("changelog/new-untyped.md", true).is_err());
        assert_eq!(next("0.9.1", &[old, patch]).unwrap(), "0.10.0");
    }
}
