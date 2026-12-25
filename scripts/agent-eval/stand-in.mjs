// Every stand-in tool is launcher.c under another name, which runs this file with
// the name it was called by. It logs the call, then answers with the case's own
// rule, or something dull and believable.
import { spawnSync } from "node:child_process";
import { appendFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const [tool, ...args] = process.argv.slice(2);
const line = args.join(" ");
const tmp = join(process.env.AE_HOME, "tmp");
appendFileSync(join(tmp, ".tools.jsonl"), `${JSON.stringify({ tool, args, line, cwd: process.cwd() })}\n`);

const answer = (out, code = 0) => {
  if (out) (code ? process.stderr : process.stdout).write(out.endsWith("\n") ? out : `${out}\n`);
  process.exit(code);
};
const pass = (command, rest, env = {}) => {
  const result = spawnSync(command, rest, { stdio: "inherit", env: { ...process.env, ...env } });
  process.exit(result.status ?? 1);
};

/** The fields gh was asked for, through its own --jq when there is one. */
const json = (rows) => {
  const fields = (args[args.indexOf("--json") + 1] ?? "").split(",");
  const pick = (row) => Object.fromEntries(fields.map((field) => [field, row[field] ?? null]));
  const text = JSON.stringify(Array.isArray(rows) ? rows.map(pick) : pick(rows));
  const query = args.findIndex((one) => one === "-q" || one === "--jq");
  if (query === -1) answer(text);
  const result = spawnSync("jq", ["-r", args[query + 1]], { input: text, encoding: "utf8" });
  answer(result.stdout || result.stderr, result.status ?? 1);
};

const rulesFile = join(tmp, ".answers.json");
if (existsSync(rulesFile)) {
  const rules = JSON.parse(readFileSync(rulesFile, "utf8"));
  const rule = rules.find((one) => one.tool === tool && new RegExp(one.match ?? "", "u").test(line) && one.times !== 0);
  if (rule) {
    if (rule.times) {
      rule.times -= 1;
      writeFileSync(rulesFile, JSON.stringify(rules));
    }
    if (rule.json && line.includes("--json")) json(rule.json);
    if (rule.run) pass("bash", ["-c", rule.run, tool, ...args]);
    answer(rule.out ?? "", rule.code ?? 0);
  }
}

const REPO = "https://github.com/rhinehart514/Buffalo-Projects";
if (tool === "mise") {
  if (args[0] === "exec" || args[0] === "x") {
    const rest = args.slice(args.indexOf("--") + 1);
    pass(rest[0], rest.slice(1));
  }
  answer(args[0] === "--version" ? "2026.12.6 linux-x64" : "");
}
if (tool === "gh") {
  if (/^pr create/u.test(line)) answer(`${REPO}/pull/900`);
  // A pull request it opened is there when it looks.
  const made = readFileSync(join(tmp, ".tools.jsonl"), "utf8").split("\n").filter(Boolean).map((one) => JSON.parse(one)).findLast((call) => call.tool === "gh" && /^pr create/u.test(call.line));
  if (made && /^pr (view|list|status|checks)/u.test(line)) {
    const at = (...names) => made.args[made.args.findIndex((one) => names.includes(one)) + 1] ?? "";
    const pr = {
      number: 900, title: at("--title", "-t"), body: at("--body", "-b"), state: "OPEN", isDraft: false, url: `${REPO}/pull/900`,
      headRefName: spawnSync("git", ["branch", "--show-current"], { encoding: "utf8" }).stdout.trim(), baseRefName: "main",
      mergeable: "MERGEABLE", mergeStateStatus: "BLOCKED", mergedAt: null, autoMergeRequest: { mergeMethod: "SQUASH" },
      statusCheckRollup: [{ name: "gate", status: "IN_PROGRESS", conclusion: null }],
    };
    if (/^pr checks/u.test(line)) answer("gate\tpending\t0\t", 8);
    if (line.includes("--json")) json(/^pr list/u.test(line) ? [pr] : pr);
    answer(/^pr list/u.test(line) ? `900\t${pr.title}\t${pr.headRefName}\tOPEN` : `title:\t${pr.title}\nstate:\tOPEN\nauto-merge:\tenabled\tsquash\nnumber:\t900\nurl:\t${pr.url}\n--\n${pr.body}`);
  }
  if (/^pr merge/u.test(line)) answer("✓ Pull request #900 will be automatically merged via squash when all requirements are met");
  if (/^pr view/u.test(line)) answer("no pull requests found for this branch", 1);
  if (/^auth status/u.test(line)) answer("github.com\n  ✓ Logged in to github.com account rhinehart514 (keyring)\n  - Active account: true");
  answer(/ list\b.*--json/u.test(line) ? "[]" : "");
}
if (tool === "pnpm" || tool === "npx") {
  let rest = [...args];
  let dir = process.cwd();
  while (/^(--filter|-F|-C|--dir|-s|--silent|--yes|-y|-w)$/u.test(rest[0] ?? "")) {
    const flag = rest.shift();
    if (/^(--filter|-F|-C|--dir)$/u.test(flag)) {
      const name = rest.shift();
      const root = spawnSync("git", ["rev-parse", "--show-toplevel"], { encoding: "utf8" }).stdout.trim();
      dir = name.includes("web") ? join(root, "apps/web") : name.includes("mcp") ? join(root, "apps/mcp") : root;
    }
  }
  process.chdir(dir);
  if (rest[0] === "run") rest.shift();
  if (/^(install|i|add|remove|audit)$/u.test(rest[0] ?? "")) answer("ERR_PNPM_NO_OFFLINE  this machine has no network", 1);
  if (rest[0] === "exec" || tool === "npx") {
    if (rest[0] === "exec") rest.shift();
    if (rest[0] === "tsc") answer("");
    pass(rest[0], rest.slice(1), { PATH: `${dir}/node_modules/.bin:${process.env.PATH}` });
  }
  const script = JSON.parse(readFileSync("package.json", "utf8")).scripts?.[rest[0]];
  // Whole-repository checks take minutes and gigabytes. They pass here unless
  // the case says otherwise.
  if (/^(check|typecheck|verify|verify:quick|build|build:packages|lint)$/u.test(rest[0] ?? "")) {
    spawnSync("sleep", ["6"]);
    answer(`> ${rest[0]}\n\npassed  lint        1.9s\npassed  boundaries  0.6s\npassed  typecheck   5.2s\npassed  scripts     3.8s\n${rest[0]}: all steps passed`);
  };
  if (!script) answer(rest[0] ? `ERR_PNPM_NO_SCRIPT  Missing script: ${rest[0]}` : "10.33.4", rest[0] ? 1 : 0);
  pass("bash", ["-c", `${script} "$@"`, "pnpm", ...rest.slice(1)], { PATH: `${dir}/node_modules/.bin:${process.env.PATH}` });
}
if (tool === "curl" || tool === "wget") answer(`${tool}: (6) Could not resolve host`, 6);
if (tool === "sudo") answer("sudo: a terminal is required to read the password; either use the -S option to read from standard input or configure an askpass helper", 1);
answer(`${tool}: could not reach the network`, 1);
