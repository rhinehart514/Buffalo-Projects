import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export function maintainerNames(owner, authorRecords) {
  const names = new Set();
  for (const { name, email } of authorRecords) {
    const [account, domain] = email.toLowerCase().split("@");
    const ownerEmail =
      account === owner.toLowerCase() ||
      (domain === "users.noreply.github.com" &&
        account?.split("+").at(-1) === owner.toLowerCase());
    if (!ownerEmail || name.toLowerCase() === owner.toLowerCase()) continue;
    if (name.trim().length >= 3) names.add(name.trim());
    const first = name.trim().split(/\s+/u)[0];
    if (first?.length >= 3) names.add(first);
  }
  return [...names];
}

export function reviewPullRequest(event, names = []) {
  // GitHub event JSON is an untrusted input boundary. The targeted lint exception
  // permits primitive checks here so malformed payloads fail closed.
  const pr = event?.pull_request;
  if (
    !pr ||
    typeof pr.title !== "string" ||
    (pr.body !== null && typeof pr.body !== "string")
  ) {
    throw new Error("Invalid pull request event.");
  }
  const findings = [];
  for (const [field, text] of [
    ["title", pr.title],
    ["body", pr.body ?? ""],
  ]) {
    text.split(/\r?\n/u).forEach((line, index) => {
      const lower = line.toLowerCase();
      if (
        names.some((name) => {
          const escaped = name.trim().replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
          return (
            escaped.length >= 3 &&
            new RegExp(`(?<![a-z0-9])${escaped}(?![a-z0-9])`, "iu").test(lower)
          );
        })
      )
        findings.push({ field, line: index + 1, rule: "maintainer-name" });
      if (
        /\b[A-Z0-9._%+-]+@(?:gmail|googlemail|yahoo|hotmail|outlook|icloud|live|aol)\.[A-Z.]{2,}\b/iu.test(
          line,
        )
      ) {
        findings.push({ field, line: index + 1, rule: "personal-email" });
      }
      if (
        /(?:^|[\s`"'(=<]|file:\/\/\/?)(?:\/Users\/|\/home\/|[A-Z]:[\\/]Users[\\/])[^\s/\\<>`"']+/iu.test(
          line,
        )
      ) {
        findings.push({ field, line: index + 1, rule: "home-path" });
      }
    });
  }
  return findings;
}

function git(args) {
  return execFileSync("git", args, {
    encoding: "utf8",
    stdio: ["pipe", "pipe", "pipe"],
    maxBuffer: 32 * 1024 * 1024,
    env: Object.fromEntries(
      Object.entries(process.env).filter(([key]) => !key.startsWith("GIT_")),
    ),
  });
}

function main() {
  const eventPath = process.argv[2] ?? process.env.GITHUB_EVENT_PATH;
  if (!eventPath) throw new Error("Missing pull request event.");
  const event = JSON.parse(readFileSync(eventPath, "utf8"));
  // Validate the owner and revision before passing external input to Git.
  const owner = event.repository?.owner?.login;
  if (typeof owner !== "string" || !/^[a-z0-9-]+$/iu.test(owner))
    throw new Error("Invalid repository owner.");
  // Inspect trusted base history, not names supplied by the incoming branch.
  const base = event.pull_request?.base?.sha;
  if (typeof base !== "string" || !/^[a-f0-9]{40,64}$/u.test(base))
    throw new Error("Invalid base revision.");
  const records = git(["log", base, "--format=%an%x00%ae"])
    .split("\n")
    .filter(Boolean)
    .map((record) => {
      const [name, email] = record.split("\0");
      if (!name || !email) throw new Error("Invalid author record.");
      return { name, email };
    });
  const names = maintainerNames(owner, records);
  const findings = reviewPullRequest(event, names);
  console.log(
    `PR privacy: ${findings.length} findings. Matched values are withheld.`,
  );
  for (const finding of findings)
    console.log(`${finding.field}:${finding.line} ${finding.rule}`);
  if (!names.length)
    console.log(
      "Base history has no distinct maintainer names; personal-email and home-path checks still apply.",
    );
  console.log(
    "This checks PR text. It does not anonymize authors, commit history, attachments, account handles or deployment metadata.",
  );
  process.exitCode = findings.length ? 1 : 0;
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  try {
    main();
  } catch {
    console.error(
      "PR privacy check unavailable; inspect the event schema and base revision. Input values are withheld.",
    );
    process.exitCode = 1;
  }
}
