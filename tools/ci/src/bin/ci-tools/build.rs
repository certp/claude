use std::{
    env, fs,
    path::Path,
    process::Command,
};

use regex::Regex;

use super::{Result, bank, require};

fn hex(bytes: &[u8]) -> String {
    use std::fmt::Write as _;
    let mut output = String::with_capacity(bytes.len() * 2);
    for byte in bytes {
        write!(output, "{byte:02x}").expect("writing to String");
    }
    output
}

fn build_identity(version: &str) -> Result<(String, String)> {
    let mut seed = [0u8; 32];
    let mut uuid = [0u8; 16];
    getrandom::fill(&mut seed).map_err(|_| "OS randomness unavailable")?;
    getrandom::fill(&mut uuid).map_err(|_| "OS randomness unavailable")?;
    uuid[6] = (uuid[6] & 0x0f) | 0x40;
    uuid[8] = (uuid[8] & 0x3f) | 0x80;
    let id = hex(&uuid);
    let build = format!(
        "{version}+{}-{}-{}-{}-{}",
        &id[..8],
        &id[8..12],
        &id[12..16],
        &id[16..20],
        &id[20..]
    );
    Ok((hex(&seed), build))
}

pub fn run(root: &Path) -> Result<()> {
    let version = fs::read_to_string(root.join("VERSION"))?;
    let version = version.trim();
    require(
        Regex::new(r"^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$")?
            .is_match(version),
        "Invalid release VERSION",
    )?;
    let source = env::var("QUESTION_BANK_SOURCE").unwrap_or_else(|_| "real".into());
    bank::source(root, &source)?;
    let (seed, id) = build_identity(version)?;
    let output = root.join("dist");
    match fs::remove_dir_all(&output) {
        Ok(()) => {}
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => {}
        Err(e) => return Err(e.into()),
    }

    // Only the pinned private engine and Vite's JavaScript interface require Node.
    // The seed is passed in the child environment and is never logged.
    let run = |command: &mut Command| -> Result<()> {
        let status = command
            .current_dir(root)
            .env("QUESTION_BUILD_SEED", &seed)
            .env("VITE_APP_BUILD_ID", &id)
            .status()?;
        require(status.success(), "Build subprocess failed")
    };
    run(Command::new("node").arg("scripts/compile-question-banks.ts"))?;
    #[cfg(windows)]
    run(Command::new("cmd").args(["/d", "/s", "/c", "vp build"]))?;
    #[cfg(not(windows))]
    run(Command::new("vp").arg("build"))?;
    run(Command::new("node").arg("scripts/prepare-static.ts"))?;

    let html = fs::read(output.join("index.html"))?;
    for cert in ["ccaf", "ccao", "ccdf", "ccap"] {
        for mode in ["learn", "exam"] {
            let directory = output.join(cert).join(mode);
            fs::create_dir_all(&directory)?;
            fs::write(directory.join("index.html"), &html)?;
        }
    }
    fs::write(output.join("version.txt"), format!("{id}\n"))?;
    fs::write(output.join(".nojekyll"), "")?;
    fs::write(output.join("robots.txt"), "User-agent: *\nDisallow: /\n")?;
    bank::source(root, &source)?;
    bank::seal_build(&output, &source)?;
    println!("PASS: static SPA entry points, encrypted hashed question banks, no server output");
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn fresh_seed_and_rfc4122_build_id() {
        let (seed, build) = build_identity("1.2.3").unwrap();
        let (next, next_build) = build_identity("1.2.3").unwrap();
        assert_eq!(seed.len(), 64);
        assert_ne!(seed, next);
        assert_ne!(build, next_build);
        assert!(
            Regex::new(r"^1\.2\.3\+[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$")
                .unwrap()
                .is_match(&build)
        );
    }
}
