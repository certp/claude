use serde_json::{Map, Value, json};
use sha2::{Digest, Sha256};
use std::{
    collections::HashSet,
    fs::{self, OpenOptions},
    io::Write,
    path::{Path, PathBuf},
    sync::LazyLock,
};

use super::{Result, require};

const BANKS: [(&str, usize, usize); 4] = [
    ("ccaf", 283, 5),
    ("ccao", 193, 7),
    ("ccdf", 155, 8),
    ("ccap", 113, 7),
];
const LOCALES: [&str; 3] = ["en", "vi", "ja"];
const MARKER: &str = ".synthetic-bank";
const SEAL: &str = "question-build.sha256";
const SOURCE: &str = "question-source.txt";
static FIXTURES: LazyLock<Value> = LazyLock::new(|| {
    serde_json::from_str(include_str!("fixtures.json")).expect("valid synthetic fixture templates")
});

fn rendition(locale: &str, index: usize, id: &str, choices: &[&str], correct: &[&str]) -> Value {
    let scenario = &FIXTURES["scenarios"][index % 6][locale];
    let copy = &FIXTURES["copy"][locale];
    let get = |key: &str| copy[key].as_str().expect("fixture text");
    let scenario_text = scenario[0].as_str().expect("scenario text");
    let valid = scenario[1].as_str().expect("valid choice");
    let invalid = scenario[2].as_str().expect("invalid choice");
    let long = index % 11 == 3;
    let details = if long {
        format!(" {}", get("detail")).repeat(18)
    } else {
        String::new()
    };
    let lead = format!("{} {id}: {scenario_text}{details}", get("fixture"));
    let ask = get("ask");
    let stem = match index % 6 {
        0 => format!("{lead} {ask}"),
        1 => format!("<p>{lead}</p><p><strong>{ask}</strong></p>"),
        2 => format!(
            "<p>{lead}</p><ul><li>Input: A &amp; B</li><li>Status: <em>ready</em></li></ul><pre><code>count &lt; 4</code></pre><p>{ask}</p>"
        ),
        3 => format!(
            "<p>{lead}</p><ol><li><code>validate(input)</code></li><li><code>record(status)</code></li></ol><p>{ask}</p>"
        ),
        4 => format!(
            "<p>{lead}</p><blockquote><p>café · Việt · 日本語 · ＡＢＣ · ①</p></blockquote><p>{ask}</p>"
        ),
        _ => format!(
            "<p>{lead}</p><p><code>{{\"status\":\"ready\",\"count\":3}}</code></p><p>{ask}</p>"
        ),
    };
    let choices: Map<String, Value> = choices
        .iter()
        .map(|key| {
            let label = if correct.contains(key) {
                valid
            } else {
                invalid
            };
            let mut value = format!("{label} ({key})");
            if long {
                value.push_str(&format!(" — {}", get("detail")).repeat(5));
            }
            if index % 7 == 2 {
                value = format!("<p>{value}</p>");
            }
            (key.to_string(), Value::String(value))
        })
        .collect();
    json!({"stem": stem, "choices": choices})
}

fn explanation(locale: &str, index: usize, id: &str, marker: &str) -> Value {
    let copy = &FIXTURES["copy"][locale];
    let get = |key: &str| copy[key].as_str().expect("fixture text");
    let mut html = format!(
        "<p>{} {marker} ({id}).</p><p>{}</p>",
        get("answer"),
        get("reason")
    );
    if index % 9 == 6 {
        html.push_str(&format!(
            "<ul><li><code>validate(input)</code></li><li>{}</li></ul>",
            get("tip")
        ));
    }
    let mut value = json!({"html": html});
    if locale == "en" || index.is_multiple_of(4) {
        value["tip"] = json!({"text": get("tip")});
    }
    value
}

fn record(cert: &str, domains: usize, index: usize) -> Value {
    let id = format!("synthetic-{cert}-{:04}", index + 1);
    let value = u64::from((index as u32 + 1).wrapping_mul(2_654_435_761) ^ 109);
    let length = if index == 0 {
        4
    } else {
        3 + (value % 4) as usize
    };
    let choices = &["A", "B", "C", "D", "E", "F"][..length];
    let mut correct = vec![choices[value as usize % length]];
    if index % 5 == 4 {
        correct.push(choices[((value + 1) % length as u64) as usize]);
    }
    let marker = if correct.len() == 1 {
        format!("[[choice:{}]]", correct[0])
    } else {
        format!("[[choices:{}]]", correct.join(","))
    };
    let questions: Map<String, Value> = LOCALES
        .into_iter()
        .map(|locale| {
            (
                locale.to_owned(),
                rendition(locale, index, &id, choices, &correct),
            )
        })
        .collect();
    let explanations: Map<String, Value> = LOCALES
        .into_iter()
        .filter(|locale| {
            !(*locale == "vi" && index % 17 == 16 || *locale == "ja" && index % 19 == 18)
        })
        .map(|locale| (locale.to_owned(), explanation(locale, index, &id, &marker)))
        .collect();
    json!({
        "id": id,
        "domain": format!("d{}", index % domains + 1),
        "choiceIds": choices,
        "correctChoiceIds": correct,
        "questions": questions,
        "explanations": explanations
    })
}

fn records(cert: &str, count: usize, domains: usize) -> Vec<Value> {
    (0..count)
        .map(|index| record(cert, domains, index))
        .collect()
}

fn bytes(value: &Value) -> Result<Vec<u8>> {
    let mut bytes = serde_json::to_vec(value)?;
    bytes.push(b'\n');
    Ok(bytes)
}

fn assert_bytes(path: &Path, expected: &[u8]) -> Result<()> {
    require(
        fs::symlink_metadata(path)?.is_file() && fs::read(path)? == expected,
        "Unexpected synthetic file content",
    )
}

fn aggregate_paths(root: &Path) -> impl Iterator<Item = PathBuf> + '_ {
    BANKS
        .into_iter()
        .map(|(cert, _, _)| root.join(format!("data/{cert}.json")))
}

pub fn assert_aggregates(root: &Path, required: bool) -> Result<()> {
    if !required && !aggregate_paths(root).any(|path| path.exists()) {
        return Ok(());
    }
    for (cert, count, domains) in BANKS {
        let expected = bytes(&json!({"qs": records(cert, count, domains)}))?;
        assert_bytes(&root.join(format!("data/{cert}.json")), &expected)?;
    }
    Ok(())
}

pub fn source(root: &Path, mode: &str) -> Result<()> {
    require(
        matches!(mode, "real" | "synthetic"),
        "Unknown question bank source",
    )?;
    let synthetic = mode == "synthetic";
    let marker = root.join(MARKER);
    require(
        marker.exists() == synthetic,
        "Question bank source marker mismatch",
    )?;
    if synthetic {
        assert_bytes(&marker, b"synthetic-v1\n")?;
        require(
            !root.join("questions/.git").exists(),
            "Private checkout in synthetic workspace",
        )?;
    }
    for (cert, count, domains) in BANKS {
        let directory = root.join(format!("questions/data/{cert}"));
        if synthetic {
            let records = records(cert, count, domains);
            let ids = records
                .iter()
                .map(|record| &record["id"])
                .collect::<Vec<_>>();
            assert_bytes(&directory.join("index.json"), &bytes(&json!(ids))?)?;
            require(
                fs::read_dir(&directory)?.count() == count + 1,
                "Unexpected synthetic source files",
            )?;
            for record in records {
                let id = record["id"].as_str().expect("synthetic ID");
                assert_bytes(&directory.join(format!("{id}.json")), &bytes(&record)?)?;
            }
        } else {
            let ids: Vec<String> =
                serde_json::from_slice(&fs::read(directory.join("index.json"))?)?;
            require(ids.len() == count, "Invalid question inventory")?;
            require(
                ids.iter().collect::<HashSet<_>>().len() == count,
                "Duplicate question IDs",
            )?;
            require(
                ids.iter().all(|id| !id.starts_with("synthetic-")),
                "Mixed or unexpected question bank provenance",
            )?;
        }
    }
    if synthetic {
        assert_aggregates(root, false)?;
    }
    Ok(())
}

pub fn generate(root: &Path) -> Result<()> {
    if root.join(MARKER).exists() {
        return source(root, "synthetic");
    }
    for path in [
        "questions/.git",
        "questions/data",
        "data",
        "dist",
        "public/banks",
    ] {
        require(
            !root.join(path).exists(),
            "Synthetic generation requires a clean workspace",
        )?;
    }
    for (cert, count, domains) in BANKS {
        let directory = root.join(format!("questions/data/{cert}"));
        fs::create_dir_all(&directory)?;
        let records = records(cert, count, domains);
        let ids = records
            .iter()
            .map(|record| &record["id"])
            .collect::<Vec<_>>();
        fs::write(directory.join("index.json"), bytes(&json!(ids))?)?;
        for record in records {
            let id = record["id"].as_str().expect("synthetic ID");
            fs::write(directory.join(format!("{id}.json")), bytes(&record)?)?;
        }
    }
    OpenOptions::new()
        .write(true)
        .create_new(true)
        .open(root.join(MARKER))?
        .write_all(b"synthetic-v1\n")?;
    source(root, "synthetic")
}

fn visit(directory: &Path, relative: &str, hash: &mut Sha256) -> Result<()> {
    let mut entries =
        fs::read_dir(directory.join(relative))?.collect::<std::io::Result<Vec<_>>>()?;
    // JavaScript's default sort compares UTF-16 code units, not Unicode scalar values.
    entries.sort_by(|a, b| {
        a.file_name()
            .to_string_lossy()
            .encode_utf16()
            .cmp(b.file_name().to_string_lossy().encode_utf16())
    });
    for entry in entries {
        let name = entry
            .file_name()
            .into_string()
            .map_err(|_| "Invalid artifact filename")?;
        let path = if relative.is_empty() {
            name
        } else {
            format!("{relative}/{name}")
        };
        if path == SEAL {
            continue;
        }
        let metadata = fs::symlink_metadata(entry.path())?;
        if metadata.is_dir() {
            visit(directory, &path, hash)?;
        } else {
            require(metadata.is_file(), "Unexpected build artifact type")?;
            hash.update(serde_json::to_vec(&path)?);
            let mut file = fs::File::open(entry.path())?;
            let mut file_hash = Sha256::new();
            use std::io::Read as _;
            let mut chunk = [0; 8192];
            loop {
                let size = file.read(&mut chunk)?;
                if size == 0 {
                    break;
                }
                file_hash.update(&chunk[..size]);
            }
            hash.update(file_hash.finalize());
        }
    }
    Ok(())
}

fn build_digest(directory: &Path) -> Result<String> {
    let mut hash = Sha256::new();
    visit(directory, "", &mut hash)?;
    let mut hex = String::with_capacity(65);
    for byte in hash.finalize() {
        use std::fmt::Write as _;
        write!(hex, "{byte:02x}")?;
    }
    hex.push('\n');
    Ok(hex)
}

pub fn assert_build(directory: &Path, mode: &str) -> Result<()> {
    require(
        matches!(mode, "real" | "synthetic"),
        "Unknown deployment source",
    )?;
    assert_bytes(&directory.join(SOURCE), format!("{mode}\n").as_bytes())?;
    assert_bytes(&directory.join(SEAL), build_digest(directory)?.as_bytes())
}

pub fn seal_build(directory: &Path, mode: &str) -> Result<()> {
    require(
        matches!(mode, "real" | "synthetic"),
        "Unknown deployment source",
    )?;
    fs::write(directory.join(SOURCE), format!("{mode}\n"))?;
    fs::write(directory.join(SEAL), build_digest(directory)?)?;
    assert_build(directory, mode)
}
