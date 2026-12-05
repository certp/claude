use regex::{Regex, RegexSet};
use std::{
    collections::BTreeSet,
    io::{self, Read},
    process::{Command, Stdio},
    sync::LazyLock,
    thread,
};

const LIMIT: usize = 16 * 1024 * 1024;
static SAFE: LazyLock<RegexSet> = LazyLock::new(|| {
    RegexSet::new([
    r#"^(?:Test Files|Tests)\s+[0-9]+ (?:passed|failed)(?:\s*\|\s*[0-9]+ (?:passed|failed))*\s*\([0-9]+\)$"#,
    r#"^[0-9]+ (?:passed|failed)(?: \([0-9.]+[ms]+\))?$"#,
    r#"^E2E_TIMING (?:chromium|firefox|webkit) [a-f0-9]{20} (?:passed|failed|timedOut|skipped|interrupted) [0-9]+ms$"#,
    r#"^dist/assets/[A-Za-z0-9_.-]+\s+[0-9.]+ kB(?:\s*│ gzip:\s*[0-9.]+ kB)?$"#,
    r#"^E2E_LAYOUT (320|390|393|767|768|834|1023|1024|1194|1366|1920)(?: -?[0-9]+){4}$"#,
    r#"^E2E_PAGE_ERROR (resize-observer|type-error|reference-error|abort-error|invalid-state|other)$"#,
    r#"^SURFACE diagnostic (not-ready|stale-width|missing-context|blank-pixels)$"#,
    r#"^SURFACE parity (ccaf|ccao|ccdf|ccap) sections=[0-9]+ mismatches=[0-9]+$"#,
    r#"^SURFACE corpus (ccaf|ccao|ccdf|ccap) questions=[0-9]+ sections=[0-9]+$"#,
    r#"^BANK_FINGERPRINT ccaf vi [a-f0-9]{8}$"#,
    r#"^PHASE3 worker bytes=[0-9]+$"#,
    r#"^SVG renderer bytes=[0-9]+$"#,
    r#"^MARKDOWN_AUDIT (ccaf|ccao|ccap|ccdf) records=[0-9]+ ready=[0-9]+ fields=[0-9]+ accepted=[0-9]+ unsupported=[0-9]+ roundtrip=[0-9]+ text=[0-9]+ references=[0-9]+$"#,
    r#"^MARKDOWN_BLOCKED_FEATURES (ccaf|ccao|ccap|ccdf) layout=[0-9]+ attributes=[0-9]+ table=[0-9]+ list=[0-9]+ code=[0-9]+ link=[0-9]+ other=[0-9]+$"#,
    r#"^MARKDOWN_ROUNDTRIP (ccaf|ccao|ccap|ccdf) structure=[0-9]+ attributes=[0-9]+ whitespace=[0-9]+ wording=[0-9]+$"#,
    r#"^MARKDOWN_WHITESPACE (ccaf|ccao|ccap|ccdf) edge=[0-9]+ interior=[0-9]+ unicode=[0-9]+ code=[0-9]+$"#,
    r#"^MARKDOWN_STAGED (PASS|BLOCKED) records=[0-9]+ ready=[0-9]+ fields=[0-9]+ accepted=[0-9]+$"#,
    r#"^MARKDOWN_BLOCKED_DETAIL (ccaf|ccao|ccap|ccdf) nbsp=[0-9]+ comment=[0-9]+ rule=[0-9]+ otherTag=[0-9]+ className=[0-9]+ otherAttribute=[0-9]+$"#,
    r#"^BANK8 (ccaf|ccao|ccap|ccdf) manifest=[0-9]+(?: (?:core|(?:questions|explanations)-[a-z0-9-]+)=[0-9]+)+$"#,
    r#"^PHASE3 synthetic v2=[0-9]+ v3=[0-9]+ v2-open-ms=[0-9.]+ v3-open-ms=[0-9.]+ v2-read-ms=[0-9.]+ v3-read-ms=[0-9.]+$"#,
    r#"^PASS: static SPA entry points, encrypted hashed question banks, no server output$"#,
    ])
    .expect("valid diagnostic allowlist")
});
static ANSI: LazyLock<Regex> =
    LazyLock::new(|| Regex::new(r"\x1b\[[0-?]*[ -/]*[@-~]").expect("valid ANSI CSI pattern"));
static FAILED: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(
        r"^[0-9]+\) \[[A-Za-z0-9_-]+\] › (tests/e2e/[A-Za-z0-9_.-]+\.spec\.ts:[0-9]+:[0-9]+)",
    )
    .expect("valid E2E location pattern")
});
static LOCATION: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r"(?:^|[\s(/])((?:src|tests|scripts)/[A-Za-z0-9_./$-]+\.tsx?)(?::([0-9]+)(?::([0-9]+))?|\(([0-9]+),([0-9]+)\))")
        .expect("valid source location pattern")
});
static CODE: LazyLock<Regex> =
    LazyLock::new(|| Regex::new(r"\berror (TS[0-9]{4}):").expect("valid diagnostic code pattern"));

// Drain both child streams concurrently. Retain at most the existing 16 MiB per stream.
// Never inherit a private child's stdout or stderr, even on failure.
fn drain(mut reader: impl Read) -> io::Result<(Vec<u8>, bool)> {
    let mut bytes = Vec::new();
    let mut chunk = [0; 8192];
    let mut overflow = false;
    loop {
        let size = reader.read(&mut chunk)?;
        if size == 0 {
            return Ok((bytes, overflow));
        }
        let keep = size.min(LIMIT.saturating_sub(bytes.len()));
        bytes.extend_from_slice(&chunk[..keep]);
        overflow |= keep != size;
    }
}

fn summarize(output: &str, failed: bool) -> Vec<String> {
    let mut summaries = Vec::new();
    let mut tests = BTreeSet::new();
    let mut locations = BTreeSet::new();
    let output = ANSI.replace_all(output, "");
    for line in output.lines() {
        let summary = line.trim();
        if SAFE.is_match(summary) && !summary.contains('\x1b') {
            summaries.push(summary.to_owned());
        }
        if !failed {
            continue;
        }
        if let Some(test) = FAILED.captures(summary) {
            tests.insert(test[1].to_owned());
        }
        let code = CODE.captures(line);
        for location in LOCATION.captures_iter(line) {
            let number = location.get(2).or_else(|| location.get(4));
            let column = location.get(3).or_else(|| location.get(5));
            let number = number.map_or("1", |m| m.as_str());
            let column = column.map_or("1", |m| m.as_str());
            let suffix = code
                .as_ref()
                .map_or_else(String::new, |c| format!(" {}", &c[1]));
            locations.insert(format!("{}:{number}:{column}{suffix}", &location[1]));
        }
    }
    if failed {
        summaries.extend(tests.into_iter().map(|test| format!("Failed E2E: {test}")));
        summaries.extend(locations);
    }
    summaries
}

pub fn run(args: &[String]) -> u8 {
    let Some((program, args)) = args.split_first() else {
        eprintln!("Missing private check command");
        return 1;
    };
    let Ok(mut child) = Command::new(program)
        .args(args)
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
    else {
        eprintln!("Private-data check failed; raw diagnostics intentionally withheld.");
        return 1;
    };
    let stdout = child.stdout.take().expect("piped stdout");
    let stderr = child.stderr.take().expect("piped stderr");
    let stdout = thread::spawn(move || drain(stdout));
    let stderr = thread::spawn(move || drain(stderr));
    let status = child.wait();
    let (Ok(Ok((stdout, out_overflow))), Ok(Ok((stderr, err_overflow)))) =
        (stdout.join(), stderr.join())
    else {
        eprintln!("Private-data check failed; raw diagnostics intentionally withheld.");
        return 1;
    };
    let code = status
        .ok()
        .and_then(|s| s.code())
        .and_then(|code| u8::try_from(code).ok())
        .unwrap_or(1);
    if out_overflow || err_overflow {
        eprintln!("Private-data check failed; output limit exceeded; raw diagnostics withheld.");
        return 1;
    }
    for stream in [stdout, stderr] {
        for line in summarize(&String::from_utf8_lossy(&stream), code != 0) {
            println!("{line}");
        }
    }
    if code == 0 {
        println!("Private-data check passed.");
    } else {
        eprintln!("Private-data check failed; raw diagnostics intentionally withheld.");
    }
    code
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_allowlisted_diagnostics_leave_the_boundary() {
        let input = concat!(
            "SECRET_BANK_CONTENT\n",
            "  5 passed (1.2s)\n",
            "\x1b[32mE2E_TIMING chromium 0123456789abcdef0123 passed 100ms\x1b[0m\n",
            "5 passed (1.2s) SECRET_BANK_CONTENT\n",
            "E2E_TIMING chromium 0123456789abcdef0123 passed 100ms SECRET_BANK_CONTENT\n",
            "SURFACE parity ccaf sections=100 mismatches=0\n",
            "src/example.ts(4,5): error TS1234: SECRET_BANK_CONTENT\n",
        );
        let safe = summarize(input, false);
        assert_eq!(safe.len(), 3);
        let failed = summarize(input, true).join("\n");
        assert!(failed.contains("src/example.ts:4:5 TS1234"));
        assert!(!failed.contains("SECRET_BANK_CONTENT"));
    }

    #[test]
    fn output_limit_is_enforced() {
        let (bytes, overflow) = drain(io::repeat(0).take((LIMIT + 1) as u64)).unwrap();
        assert_eq!(bytes.len(), LIMIT);
        assert!(overflow);
    }
}
