use regex::Regex;
use serde_json::{Value, json};
use std::{
    collections::HashSet,
    env,
    fs::{self, OpenOptions},
    io::Write,
    path::Path,
    process::{Command, Stdio},
    sync::LazyLock,
};

use super::{Result, bank, require, temporary_workspace};

static ID: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"^[A-Za-z0-9_-]+$").unwrap());
static DEPLOYMENT: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"^dpl_[A-Za-z0-9]+$").unwrap());
static HOST: LazyLock<Regex> =
    LazyLock::new(|| Regex::new(r"^[A-Za-z0-9-]+\.vercel\.app$").unwrap());
static PR: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"^[1-9][0-9]*$").unwrap());
static SHA: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"^[0-9a-f]{40}$").unwrap());

fn required(name: &str) -> Result<String> {
    let value = env::var(name)?;
    require(!value.is_empty(), "Missing preview configuration")?;
    Ok(value)
}

fn command_output(command: &mut Command) -> Result<String> {
    let output = command.output()?;
    require(output.status.success(), "Preview subprocess failed")?;
    Ok(String::from_utf8(output.stdout)?.trim().to_owned())
}

fn decode_response(body: &str, status: u16, path: &str, method: &str) -> Result<Option<Value>> {
    if status == 404 && (method == "DELETE" || path.starts_with("/v13/deployments/"))
        || status == 204
    {
        return Ok(None);
    }
    require((200..300).contains(&status), "Vercel API request failed")?;
    Ok(Some(serde_json::from_str(body)?))
}

struct Client {
    token: String,
    project: String,
    org: String,
}

impl Client {
    fn new() -> Result<Self> {
        let token = required("VERCEL_TOKEN")?;
        let project = required("VERCEL_PROJECT_ID")?;
        let org = required("VERCEL_ORG_ID")?;
        require(
            !token.contains(['\r', '\n']) && ID.is_match(&project) && ID.is_match(&org),
            "Invalid preview configuration",
        )?;
        Ok(Self {
            token,
            project,
            org,
        })
    }

    fn request(&self, path: &str, method: &str) -> Result<Option<Value>> {
        let mut url = format!("https://api.vercel.com{path}");
        if self.org.starts_with("team_") {
            url.push(if url.contains('?') { '&' } else { '?' });
            url.push_str(&format!("teamId={}", self.org));
        }
        // Pass the authorization header through stdin, never stdout or a logged command line.
        let mut child = Command::new("curl")
            .args([
                "--silent",
                "--show-error",
                "--max-time",
                "30",
                "--request",
                method,
                "--header",
                "@-",
                "--write-out",
                "\n%{http_code}",
                &url,
            ])
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::null())
            .spawn()?;
        {
            let mut input = child.stdin.take().expect("piped header");
            writeln!(input, "Authorization: Bearer {}", self.token)?;
        }
        let output = child.wait_with_output()?;
        require(output.status.success(), "Vercel API transport failed")?;
        let raw = String::from_utf8(output.stdout)?;
        let (body, status) = raw
            .rsplit_once('\n')
            .ok_or("Missing Vercel response status")?;
        decode_response(body, status.parse()?, path, method)
    }

    fn validate_project(&self) -> Result<()> {
        let project = self
            .request(&format!("/v9/projects/{}", self.project), "GET")?
            .ok_or("Missing Vercel project")?;
        require(
            project["id"].as_str() == Some(self.project.as_str()) && project["link"].is_null(),
            "Expected dedicated Vercel project",
        )
    }

    fn list(&self) -> Result<Vec<Value>> {
        self.validate_project()?;
        let mut deployments = Vec::new();
        let mut cursors = HashSet::new();
        let mut cursor = None;
        loop {
            let mut path = format!("/v6/deployments?projectId={}&limit=100", self.project);
            if let Some(until) = cursor {
                path.push_str(&format!("&until={until}"));
            }
            let page = self
                .request(&path, "GET")?
                .ok_or("Missing deployment list")?;
            let items = page["deployments"]
                .as_array()
                .ok_or("Invalid deployment list")?;
            deployments.extend(items.iter().cloned());
            let next = &page["pagination"]["next"];
            if next.is_null() || next.as_u64() == Some(0) {
                return Ok(deployments);
            }
            let next = next.as_u64().ok_or("Invalid pagination cursor")?;
            require(cursors.insert(next), "Repeated pagination cursor")?;
            cursor = Some(next);
        }
    }

    fn cli(&self, root: &Path, args: &[&str]) -> Result<String> {
        command_output(
            Command::new("npx")
                .args(["--yes", "vercel@48.12.1"])
                .args(args)
                .args(["--token", &self.token])
                .current_dir(root)
                .stdin(Stdio::null()),
        )
    }
}

fn eligible(deployment: &Value, pr: &str, keep: &str) -> bool {
    deployment["target"].as_str() != Some("production")
        && deployment["meta"]["previewPr"].as_str() == Some(pr)
        && deployment["url"].as_str() != Some(keep)
}

fn remove_eligible(
    deployments: &[Value],
    project: &str,
    selected_pr: Option<&str>,
    keep: &str,
    mut request: impl FnMut(&str, &str) -> Result<Option<Value>>,
    mut allowed: impl FnMut(&str) -> Result<bool>,
) -> Result<()> {
    for deployment in deployments {
        let Some(pr) = deployment["meta"]["previewPr"].as_str() else {
            continue;
        };
        if !PR.is_match(pr)
            || selected_pr.is_some_and(|selected| selected != pr)
            || !eligible(deployment, pr, keep)
            || !allowed(pr)?
        {
            continue;
        }
        let uid = deployment["uid"].as_str().ok_or("Missing deployment ID")?;
        require(DEPLOYMENT.is_match(uid), "Invalid deployment ID")?;
        let path = format!("/v13/deployments/{uid}");
        let Some(current) = request(&path, "GET")? else {
            continue;
        };
        if current["projectId"].as_str() != Some(project) || !eligible(&current, pr, keep) {
            continue;
        }
        if !allowed(pr)? {
            continue;
        }
        request(&path, "DELETE")?;
        println!("Removed {uid} (PR #{pr})");
    }
    Ok(())
}

fn pr_state(pr: &str) -> Result<Value> {
    require(PR.is_match(pr), "Invalid PR number")?;
    let repo = required("GITHUB_REPOSITORY")?;
    require(
        Regex::new(r"^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$")?.is_match(&repo),
        "Invalid repository",
    )?;
    required("GH_TOKEN")?;
    let output =
        command_output(Command::new("gh").args(["api", &format!("repos/{repo}/pulls/{pr}")]))?;
    Ok(serde_json::from_str(&output)?)
}

fn current_pr(pr: &str, expected: &str) -> Result<bool> {
    let pull = pr_state(pr)?;
    Ok(pull["state"].as_str() == Some("open") && pull["head"]["sha"].as_str() == Some(expected))
}

pub fn cleanup() -> Result<()> {
    let client = Client::new()?;
    required("GH_TOKEN")?;
    required("GITHUB_REPOSITORY")?;
    let keep = env::var("KEEP_URL").unwrap_or_default();
    let keep = keep.strip_prefix("https://").unwrap_or(&keep);
    let (selected, expected) = if keep.is_empty() {
        (None, None)
    } else {
        require(HOST.is_match(keep), "Invalid retained preview")?;
        let pr = required("PR")?;
        let expected = required("EXPECTED_HEAD")?;
        require(
            PR.is_match(&pr) && SHA.is_match(&expected),
            "Invalid preview revision",
        )?;
        (Some(pr), Some(expected))
    };
    let deployments = client.list()?;
    remove_eligible(
        &deployments,
        &client.project,
        selected.as_deref(),
        keep,
        |path, method| client.request(path, method),
        |pr| match expected.as_deref() {
            Some(expected) => current_pr(pr, expected),
            None => Ok(pr_state(pr)?["state"].as_str() == Some("closed")),
        },
    )
}

fn append(path: &str, text: &str) -> Result<()> {
    OpenOptions::new()
        .create(true)
        .append(true)
        .open(path)?
        .write_all(text.as_bytes())?;
    Ok(())
}

fn bootstrap(client: &Client, root: &Path) -> Result<()> {
    let temp = temporary_workspace()?;
    let result = (|| -> Result<()> {
        let output = temp.join(".vercel/output");
        fs::create_dir_all(output.join("static"))?;
        fs::copy(
            root.join(".vercel/project.json"),
            temp.join(".vercel/project.json"),
        )?;
        fs::write(output.join("config.json"), "{\"version\":3}")?;
        fs::write(
            output.join("static/index.html"),
            "<!doctype html><title>Preview project</title>Reserved for previews.",
        )?;
        client.cli(&temp, &["deploy", "--prod", "--prebuilt", "--yes"])?;
        Ok(())
    })();
    let cleanup = fs::remove_dir_all(temp);
    result?;
    cleanup?;
    Ok(())
}

pub fn deploy(root: &Path) -> Result<()> {
    bank::assert_build(&root.join(".vercel/output/static"), "synthetic")?;
    let client = Client::new()?;
    let pr = required("PR")?;
    let expected = required("EXPECTED_HEAD")?;
    let output = required("GITHUB_OUTPUT")?;
    let summary = required("GITHUB_STEP_SUMMARY")?;
    require(
        PR.is_match(&pr) && SHA.is_match(&expected),
        "Invalid preview revision",
    )?;
    client.validate_project()?;
    if !current_pr(&pr, &expected)? {
        return Ok(());
    }
    fs::write(
        root.join(".vercel/project.json"),
        serde_json::to_vec(&json!({"orgId":client.org,"projectId":client.project}))?,
    )?;
    fs::write(
        root.join(".vercel/output/config.json"),
        serde_json::to_vec(&json!({
            "version": 3,
            "routes": [
                {"src":"/(.*)","headers":{"Cache-Control":"no-store","X-Robots-Tag":"noindex, nofollow"},"continue":true},
                {"handle":"filesystem"},
                {"src":"/([^/]+/[^/]+)/?","dest":"/$1/index.html"},
                {"src":"/","dest":"/index.html"}
            ]
        }))?,
    )?;
    let production = client
        .request(
            &format!(
                "/v6/deployments?projectId={}&target=production&state=READY&limit=1",
                client.project
            ),
            "GET",
        )?
        .ok_or("Missing production deployment list")?;
    if production["deployments"]
        .as_array()
        .ok_or("Invalid deployment list")?
        .is_empty()
    {
        if !current_pr(&pr, &expected)? {
            return Ok(());
        }
        // Preserve the existing dedicated-project bootstrap: publish only a placeholder,
        // never the question application, as production when no ready deployment exists.
        bootstrap(&client, root)?;
    }
    if !current_pr(&pr, &expected)? {
        return Ok(());
    }
    let url = client.cli(
        root,
        &[
            "deploy",
            "--target=preview",
            "--prebuilt",
            "--yes",
            "--meta",
            &format!("previewPr={pr}"),
            "--meta",
            &format!("previewHead={expected}"),
        ],
    )?;
    let host = url.strip_prefix("https://").ok_or("Invalid preview URL")?;
    require(HOST.is_match(host), "Invalid preview URL")?;
    let deployment = client
        .request(&format!("/v13/deployments/{host}"), "GET")?
        .ok_or("Missing preview deployment")?;
    // Fail closed: never delete a deployment that cannot be proven to belong to
    // this dedicated project and this exact PR/revision.
    let owned = deployment["projectId"].as_str() == Some(client.project.as_str())
        && eligible(&deployment, &pr, "")
        && deployment["meta"]["previewHead"].as_str() == Some(expected.as_str());
    require(owned, "Expected owned preview deployment")?;
    if deployment["readyState"].as_str() != Some("READY") {
        client.cli(root, &["remove", &url, "--yes"])?;
        return Err("Expected a ready preview deployment".into());
    }
    if !current_pr(&pr, &expected)? {
        client.cli(root, &["remove", &url, "--yes"])?;
        return Ok(());
    }
    append(&output, &format!("url={url}\n"))?;
    append(
        &summary,
        &format!("### PR preview\n\n[Open preview]({url})\n"),
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    fn preview() -> Value {
        json!({"uid":"dpl_test","url":"test.vercel.app","projectId":"project","meta":{"previewPr":"98"}})
    }

    #[test]
    fn preserves_production_and_retained_preview() {
        let mut deployment = preview();
        assert!(eligible(&deployment, "98", ""));
        assert!(!eligible(&deployment, "99", ""));
        assert!(!eligible(&deployment, "98", "test.vercel.app"));
        deployment["target"] = json!("production");
        assert!(!eligible(&deployment, "98", ""));
    }

    #[test]
    fn rechecks_pr_before_deletion() {
        let mut requests = 0;
        let mut checks = 0;
        remove_eligible(
            &[preview()],
            "project",
            None,
            "",
            |_, method| {
                requests += 1;
                assert_eq!(method, "GET");
                Ok(Some(preview()))
            },
            |_| {
                checks += 1;
                Ok(checks == 1)
            },
        )
        .unwrap();
        assert_eq!(requests, 1);
        assert_eq!(checks, 2);
    }

    #[test]
    fn skips_missing_and_rejects_lookup_failure() {
        let mut requests = 0;
        remove_eligible(
            &[preview()],
            "project",
            None,
            "",
            |_, method| {
                requests += 1;
                assert_eq!(method, "GET");
                Ok(None)
            },
            |_| Ok(true),
        )
        .unwrap();
        assert_eq!(requests, 1);
        assert!(
            remove_eligible(
                &[preview()],
                "project",
                None,
                "",
                |_, _| Err("API unavailable".into()),
                |_| Ok(true)
            )
            .is_err()
        );
    }

    #[test]
    fn handles_missing_and_empty_success_responses() {
        assert!(
            decode_response("", 404, "/v13/deployments/dpl_test", "GET")
                .unwrap()
                .is_none()
        );
        assert!(
            decode_response("", 204, "/v13/deployments/dpl_test", "DELETE")
                .unwrap()
                .is_none()
        );
        assert!(decode_response("", 500, "/v13/deployments/dpl_test", "GET").is_err());
    }

    #[test]
    fn deletes_only_revalidated_owned_preview() {
        let mut methods = Vec::new();
        remove_eligible(
            &[preview()],
            "project",
            None,
            "",
            |_, method| {
                methods.push(method.to_owned());
                Ok(Some(preview()))
            },
            |_| Ok(true),
        )
        .unwrap();
        assert_eq!(methods, ["GET", "DELETE"]);
        methods.clear();
        remove_eligible(
            &[preview()],
            "other",
            None,
            "",
            |_, method| {
                methods.push(method.to_owned());
                Ok(Some(preview()))
            },
            |_| Ok(true),
        )
        .unwrap();
        assert_eq!(methods, ["GET"]);
    }
}
