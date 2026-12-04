mod bank;
mod build;
mod private_check;
mod vercel;

use std::{
    env, fs,
    path::{Path, PathBuf},
    process::{Command, ExitCode},
};

type Result<T> = std::result::Result<T, Box<dyn std::error::Error>>;

fn require(ok: bool, message: &str) -> Result<()> {
    if ok { Ok(()) } else { Err(message.into()) }
}

const ENGINE: [&str; 3] = [
    "src/catalog/private/codec.ts",
    "scripts/private/protection.ts",
    "scripts/private/build-material.ts",
];

fn materialize(root: &Path, engine_only: bool) -> Result<()> {
    let assembler = root.join("questions/scripts/assemble-banks.mjs");
    let engine = root.join("questions/engine");
    require(
        assembler.is_file() && ENGINE.iter().all(|path| engine.join(path).is_file()),
        "Missing private question bank v2. Run git submodule update --init --checkout.",
    )?;
    let source = env::var("QUESTION_BANK_SOURCE").unwrap_or_else(|_| "real".into());
    bank::source(root, &source)?;
    if !engine_only {
        let status = Command::new("node")
            .arg(assembler)
            .arg(root.join("data"))
            .current_dir(root)
            .status()?;
        require(status.success(), "Question bank assembler failed")?;
        if source == "synthetic" {
            bank::assert_aggregates(root, true)?;
        }
    }
    for path in ENGINE {
        let destination = root.join(path);
        fs::create_dir_all(destination.parent().expect("engine parent"))?;
        fs::copy(engine.join(path), destination)?;
    }
    Ok(())
}

fn temporary_workspace() -> Result<PathBuf> {
    for counter in 0..1000 {
        let target =
            env::temp_dir().join(format!("certp-synthetic-{}-{counter}", std::process::id()));
        let mut builder = fs::DirBuilder::new();
        #[cfg(unix)]
        {
            use std::os::unix::fs::DirBuilderExt;
            builder.mode(0o700);
        }
        match builder.create(&target) {
            Ok(()) => return Ok(target),
            Err(e) if e.kind() == std::io::ErrorKind::AlreadyExists => continue,
            Err(e) => return Err(e.into()),
        }
    }
    Err("Cannot allocate synthetic workspace".into())
}

fn synthetic_workspace(root: &Path) -> Result<()> {
    let files = Command::new("git")
        .args(["ls-files", "-z"])
        .current_dir(root)
        .output()?;
    require(files.status.success(), "Cannot enumerate tracked files")?;
    let files = String::from_utf8(files.stdout)?;
    let target = temporary_workspace()?;
    let engine_paths = ENGINE.map(|path| format!("questions/engine/{path}"));
    let mut paths = files
        .split('\0')
        .filter(|path| !path.is_empty() && *path != "questions" && !path.starts_with("questions/"))
        .map(str::to_owned)
        .collect::<Vec<_>>();
    paths.extend(engine_paths);
    paths.push("questions/scripts/assemble-banks.mjs".to_owned());
    paths.sort_unstable();
    paths.dedup();
    let result = (|| -> Result<()> {
        for path in paths {
            let source = root.join(&path);
            require(
                fs::symlink_metadata(&source)?.is_file(),
                "Only regular source files may be copied",
            )?;
            let destination = target.join(path);
            fs::create_dir_all(destination.parent().expect("workspace parent"))?;
            fs::copy(source, destination)?;
        }
        bank::generate(&target)
    })();
    if result.is_err() {
        let _ = fs::remove_dir_all(&target);
        return result;
    }
    println!("Synthetic workspace: {}", target.display());
    println!(
        "Enter this directory, build tools/ci with Cargo and set QUESTION_BANK_SOURCE=synthetic before running npm ci."
    );
    Ok(())
}

fn run(args: &[String]) -> Result<()> {
    let root = env::current_dir()?;
    match args {
        [command] if command == "synthetic-workspace" => synthetic_workspace(&root),
        [command, flag] if command == "synthetic-workspace" && flag == "--prepare" => {
            bank::generate(&root)?;
            println!("Synthetic question banks prepared.");
            Ok(())
        }
        [command, directory, source] if command == "assert-source" => {
            bank::source(Path::new(directory), source)
        }
        [command, directory, required] if command == "assert-aggregates" => {
            require(
                matches!(required.as_str(), "required" | "optional"),
                "Invalid aggregate mode",
            )?;
            bank::assert_aggregates(Path::new(directory), required == "required")
        }
        [command, directory, source] if command == "seal-build" => {
            bank::seal_build(Path::new(directory), source)
        }
        [command, directory] if command == "synthetic-generate" => bank::generate(Path::new(directory)),
        [command] if command == "vercel-cleanup" => vercel::cleanup(),
        [command] if command == "vercel-deploy" => vercel::deploy(&root),
        [command] if command == "build-static" => build::run(&root),
        [command] if command == "materialize" => materialize(&root, false),
        [command, flag] if command == "materialize" && flag == "--engine-only" => materialize(&root, true),
        [command, directory] if command == "assert-deployable" => bank::assert_build(Path::new(directory), "real"),
        [command, directory, source] if command == "assert-deployable" => bank::assert_build(Path::new(directory), source),
        _ => Err("Usage: ci-tools <private-check|synthetic-workspace|synthetic-generate|materialize|build-static|assert-deployable|vercel-deploy|vercel-cleanup>".into()),
    }
}

fn main() -> ExitCode {
    let args = env::args().skip(1).collect::<Vec<_>>();
    if let [command, rest @ ..] = args.as_slice()
        && command == "private-check"
    {
        return ExitCode::from(private_check::run(rest));
    }
    match run(&args) {
        Ok(()) => ExitCode::SUCCESS,
        Err(_) => {
            // Keep underlying file/JSON errors out of public CI, especially on real-bank input.
            eprintln!("CI tooling failed; check command arguments and input provenance.");
            ExitCode::FAILURE
        }
    }
}
