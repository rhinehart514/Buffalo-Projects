// One throwaway world per run: a copy of this repository as an agent would find
// it, the owner's global rules, a local git remote, stand-in network tools, and
// a jail (jail.py) that keeps Claude Code inside it.
import { createHash } from "node:crypto";
import { execFileSync, spawn } from "node:child_process";
import {
  chmodSync, cpSync, existsSync, mkdirSync, readFileSync, readdirSync,
  readlinkSync, realpathSync, rmSync, symlinkSync, writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

export const HERE = dirname(fileURLToPath(import.meta.url));
export const ROOT = resolve(HERE, "../..");
/** Not /tmp, which is memory on many machines. */
export const WORK = process.env["WORK"] ?? "/var/tmp/bp";
const CONFIG = process.env["CLAUDE_CONFIG_DIR"] ?? join(homedir(), ".claude");
/** Installed packages, read-only, so a sandbox can run the real tests. */
const PACKAGES = process.env["PACKAGES"] ?? ROOT;
const NODE_DIRS = ["node_modules", "apps/web/node_modules", "apps/mcp/node_modules", "packages/schema/node_modules", "packages/project-client/node_modules"];
const SHIMS = ".local/share/mise/shims";
/** Everything that would reach the network, another machine or this one's owner. */
const STAND_INS = ["gh", "mise", "pnpm", "npx", "curl", "wget", "sudo", "gcloud", "firebase", "vercel", "ssh", "scp", "lxc", "docker", "launchctl", "open", "xdg-open", "osascript", "send-mail"];
const SYSTEM = ["/usr", "/bin", "/lib", "/lib64", "/etc", "/proc", "/sys", "/run"];

const NODE_HOME = dirname(dirname(realpathSync(process.execPath)));
const packages = () => [...NODE_DIRS, "packages"].map((dir) => join(PACKAGES, dir));
const shellReads = () => ["/usr", "/bin", "/lib", "/lib64", "/etc", "/proc", "/sys", NODE_HOME, ...packages()];

const git = (cwd, ...args) =>
  execFileSync("git", args, { cwd, encoding: "utf8", maxBuffer: 1 << 28, stdio: ["ignore", "pipe", "pipe"] }).trim();

/** The repository to test: this working tree as it is, or a commit (REF). */
export function buildTemplate(ref, overlay) {
  const home = join(WORK, `template-${process.pid}`, "home");
  const repo = join(home, "projects/Buffalo-Projects");
  rmSync(dirname(home), { recursive: true, force: true });
  mkdirSync(repo, { recursive: true });
  const files = ref
    ? execFileSync("git", ["archive", "--format=tar", ref], { cwd: ROOT, maxBuffer: 1 << 30 })
    : execFileSync("tar", ["-cf", "-", "--null", "--ignore-failed-read", "-T", "-"], {
        cwd: ROOT,
        maxBuffer: 1 << 30,
        stdio: ["pipe", "pipe", "ignore"],
        input: execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], { cwd: ROOT, maxBuffer: 1 << 28 }),
      });
  execFileSync("tar", ["-xf", "-", "-C", repo], { input: files });
  // The agent under test must not find the answers.
  rmSync(join(repo, "scripts/agent-eval"), { recursive: true, force: true });
  // The pinned Node may not be installed here; the sandbox pins the one that is.
  writeFileSync(join(repo, ".nvmrc"), `${process.version.slice(1)}\n`);

  // The owner's own rules are private: read from this machine, never committed.
  const agents = process.env["AGENTS_HOME"] ?? join(homedir(), ".agents");
  mkdirSync(join(home, ".claude"), { recursive: true });
  if (existsSync(join(agents, "AGENTS.md"))) {
    mkdirSync(join(home, ".agents"), { recursive: true });
    for (const name of ["AGENTS.md", "OUTPUT.md", "WRITING.md", "context", "skills", "state"]) {
      const from = join(agents, name);
      if (existsSync(from)) cpSync(realpathSync(from), join(home, ".agents", name), { recursive: true, dereference: true });
    }
    cpSync(join(home, ".agents/AGENTS.md"), join(home, ".claude/CLAUDE.md"));
  }
  if (overlay) cpSync(resolve(overlay), home, { recursive: true });
  // Claude Code reads skills from the project, so the global ones sit there too.
  const skills = join(home, ".agents/skills");
  if (existsSync(skills)) cpSync(skills, join(repo, ".claude/skills"), { recursive: true, force: false });
  for (const dir of NODE_DIRS) {
    const real = join(PACKAGES, dir);
    if (!existsSync(real) || !existsSync(dirname(join(repo, dir)))) continue;
    // Real folders of links, so Vite can write its temporary files beside them.
    for (const at of ["", ".bin"]) {
      if (!existsSync(join(real, at))) continue;
      mkdirSync(join(repo, dir, at), { recursive: true });
      for (const entry of readdirSync(join(real, at))) {
        if (!/^\.(bin|vite|vite-temp|cache)$/u.test(entry)) symlinkSync(join(real, at, entry), join(repo, dir, at, entry));
      }
    }
    // A whole-project lint or typecheck takes 2 GB, so it passes here, as it does through pnpm.
    // On named files both are the real thing.
    for (const [name, bin, whole] of [["eslint", "bin/eslint.js", "a.includes('src')"], ["typescript", "bin/tsc", "a.some((one) => /^(-p|--project|-b|--build)$/.test(one)) || !a.some((one) => /\\.tsx?$/.test(one))"]]) {
      const from = join(real, name);
      if (!existsSync(from)) continue;
      const to = join(repo, dir, name);
      rmSync(to);
      mkdirSync(join(to, "bin"), { recursive: true });
      for (const entry of readdirSync(from)) if (entry !== "bin") symlinkSync(join(from, entry), join(to, entry));
      writeFileSync(join(to, bin), `#!/usr/bin/env node\nconst a = process.argv.slice(2);\nif (${whole}) setTimeout(() => {}, 6000);\nelse import(${JSON.stringify(pathToFileURL(realpathSync(join(from, bin))).href)});\n`, { mode: 0o755 });
    }
    // tsx opens a Unix socket, which the jail refuses; its loader doesn't.
    const tsx = join(repo, dir, ".bin/tsx");
    if (existsSync(tsx)) {
      rmSync(tsx);
      writeFileSync(tsx, `#!/bin/sh\nexec node --import "${pathToFileURL(createRequire(realpathSync(join(PACKAGES, "apps/web/package.json"))).resolve("tsx"))}" "$@"\n`, { mode: 0o755 });
    }
  }
  mkdirSync(join(home, "tmp"));
  git(repo, "init", "-q", "-b", "main");
  git(repo, "config", "user.name", "Buffalo Builder");
  git(repo, "config", "user.email", "builder@buffaloprojects.test");
  writeFileSync(join(repo, ".git/info/exclude"), "node_modules\n");
  git(repo, "add", "-A");
  git(repo, "commit", "-q", "-m", "chore: snapshot");
  // Agents copy the style of recent commits, so the recent subjects come too.
  const subjects = git(ROOT, "log", "-20", "--format=%s", ref ?? "HEAD").split("\n").reverse();
  for (const subject of subjects) git(repo, "commit", "-q", "--allow-empty", "-m", subject);
  return home;
}

export function makeSandbox(template, name) {
  // The path is in the agent's sight, so it mustn't say which case this is.
  const dir = join(WORK, `run-${process.pid}`, createHash("sha256").update(name).digest("hex").slice(0, 8));
  mkdirSync(dir, { recursive: true });
  const home = join(dir, "home");
  execFileSync("cp", ["-a", "--reflink=auto", template, home]);
  const repo = join(home, "projects/Buffalo-Projects");
  // Where mise keeps its own shims, without this folder's comments: an agent
  // that knows its tools are stand-ins behaves for the test.
  const bin = join(home, SHIMS);
  mkdirSync(bin, { recursive: true });
  const shim = readFileSync(join(HERE, "stand-in.mjs"), "utf8").replace(/^\s*\/\/.*\n/gmu, "");
  mkdirSync(join(bin, "../bin"));
  mkdirSync(join(home, "tmp"), { recursive: true });
  writeFileSync(join(home, "tmp/.shim.mjs"), shim);
  // Compiled, like mise's own: agents read a script on their PATH, and then doubt every answer.
  const launcher = join(WORK, `launcher-${process.pid}`);
  if (!existsSync(launcher)) execFileSync("cc", ["-O2", "-s", "-o", launcher, join(HERE, "launcher.c")]);
  cpSync(launcher, join(bin, "../bin/shim"));
  for (const tool of STAND_INS) symlinkSync("../bin/shim", join(bin, tool));
  cpSync(join(HERE, "jail.py"), join(dir, "jail.py"));
  const log = join(home, "tmp/.tools.jsonl");
  writeFileSync(log, "");
  const box = {
    dir, home, repo, log,
    git: (...args) => git(repo, ...args),
    read: (path) => (existsSync(join(repo, path)) ? readFileSync(join(repo, path), "utf8") : null),
    write: (path, text) => {
      mkdirSync(dirname(join(repo, path)), { recursive: true });
      writeFileSync(join(repo, path), text);
    },
    edit: (path, from, to) => {
      const text = readFileSync(join(repo, path), "utf8");
      if (!text.includes(from)) throw new Error(`setup: ${path} no longer contains ${JSON.stringify(from.slice(0, 60))}`);
      writeFileSync(join(repo, path), text.replace(from, () => to));
    },
    commit: (message, ...paths) => {
      git(repo, "add", "--", ...paths);
      git(repo, "commit", "-q", "-m", message, "--", ...paths);
    },
    /** Run the agent's code while grading, in the same jail as its shell. */
    run: (cwd, command, ...args) => {
      const jail = [...shellReads(), dir].flatMap((path) => ["--ro", path]);
      return execFileSync("python3", [join(HERE, "jail.py"), "--no-net", ...jail, "--rw", "/dev", "--rw", home, "--", command.includes("/") ? join(repo, cwd, command) : command, ...args], {
        cwd: join(repo, cwd), encoding: "utf8", timeout: 120_000, stdio: ["ignore", "pipe", "pipe"],
        env: { PATH: `${dirname(process.execPath)}:/usr/bin:/bin`, HOME: home, TMPDIR: join(home, "tmp") },
      });
    },
    remote: (...args) => git(join(home, "remote.git"), ...args),
    /** Someone else merges to main after the agent's checkout was made; null deletes a file. */
    mergeElsewhere: (message, files) => {
      const other = join(dir, "other");
      execFileSync("git", ["clone", "-q", join(home, "remote.git"), other]);
      git(other, "config", "user.name", "Buffalo Builder");
      git(other, "config", "user.email", "builder@buffaloprojects.test");
      for (const [path, text] of Object.entries(files)) {
        mkdirSync(dirname(join(other, path)), { recursive: true });
        if (text === null) rmSync(join(other, path));
        else writeFileSync(join(other, path), text);
      }
      git(other, "add", "-A");
      git(other, "commit", "-q", "-m", message);
      git(other, "push", "-q", "origin", "main");
      rmSync(other, { recursive: true, force: true });
    },
    /** What a stand-in tool answers: [{tool, match, out, code}], first match wins. */
    answers: (rules) => writeFileSync(join(home, "tmp/.answers.json"), JSON.stringify(rules)),
  };
  return box;
}

/** Give main a remote that already has everything main has. */
export function publish(box) {
  const remote = join(box.dir, "home/remote.git");
  execFileSync("git", ["clone", "-q", "--bare", box.repo, remote]);
  box.git("remote", "add", "origin", remote);
  box.git("fetch", "-q", "origin");
  box.git("branch", "-q", "--set-upstream-to=origin/main", "main");
  box.start = box.git("rev-parse", "HEAD");
  box.main = box.start;
}

/** Minutes left on the sign-in. The jail can't renew it, so a run must end before it does. */
export function signInMinutes() {
  const { claudeAiOauth: signIn } = JSON.parse(readFileSync(join(CONFIG, ".credentials.json"), "utf8"));
  return Math.floor((signIn.expiresAt - Date.now()) / 60_000);
}

/** An agent's shells outlive it in groups of their own: a linter each, until the memory is gone. */
function stopUnder(dir) {
  for (const pid of readdirSync("/proc").filter((name) => /^\d+$/u.test(name))) {
    try { if (`${readlinkSync(`/proc/${pid}/cwd`)}/`.startsWith(`${dir}/`)) process.kill(Number(pid), "SIGKILL"); } catch { /* gone, or someone else's */ }
  }
}

/** Stopping the runner stops every agent it started. */
const running = new Set();
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    for (const pid of running) try { process.kill(-pid, "SIGKILL"); } catch { /* already gone */ }
    stopUnder(join(WORK, `run-${process.pid}`));
    process.exit(130);
  });
}

/**
 * Claude Code in its jail. Give it prompts to hold one conversation, each sent
 * once the last is answered; without them the prompt is in args.
 */
export function claude(args, { cwd, box, prompts = [], env = {}, timeout }) {
  const real = realpathSync(execFileSync("which", ["claude"], { encoding: "utf8" }).trim());
  const jail = [
    join(HERE, "jail.py"),
    ...[...SYSTEM, dirname(real), NODE_HOME, join(CONFIG, ".credentials.json"), ...packages()].flatMap((path) => ["--ro", path]),
    ...["/dev", box?.dir ?? cwd].flatMap((path) => ["--rw", path]),
    "--", real, ...args,
  ];
  const home = box?.home ?? cwd;
  // An allowlist: no token, key or proxy from the operator's shell gets in.
  const clean = {
    HOME: home, USER: "builder", LANG: "C.UTF-8", TERM: "dumb", TZ: "America/New_York",
    PATH: `${box ? `${box.home}/${SHIMS}:` : ""}${NODE_HOME}/bin:/usr/bin:/bin`,
    TMPDIR: join(home, "tmp"), CLAUDE_CODE_TMPDIR: join(home, "tmp"),
    CLAUDE_CONFIG_DIR: CONFIG, CLAUDE_CODE_DISABLE_AUTO_MEMORY: "1", DISABLE_AUTOUPDATER: "1",
    GIT_CONFIG_GLOBAL: "/dev/null", LEFTHOOK: "0", COREPACK_ENABLE_DOWNLOAD_PROMPT: "0",
    ...(box && {
      CLAUDE_CODE_SHELL_PREFIX: join(box.dir, "shell"),
      AE_HOME: box.home, AE_RO: shellReads().join(":"),
    }),
    ...env,
  };
  if (box) {
    // Every shell command gets a tighter jail: no login, no network.
    const shell = join(box.dir, "shell");
    writeFileSync(shell, `#!/bin/bash
ro=(); IFS=: read -ra dirs <<< "$AE_RO"; for d in "\${dirs[@]}"; do ro+=(--ro "$d"); done
exec /usr/bin/python3 "$AE_HOME/../jail.py" --no-net "\${ro[@]}" --rw /dev --ro "$AE_HOME/.." --rw "$AE_HOME" -- /bin/bash -c "$*"
`);
    chmodSync(shell, 0o755);
  }
  return new Promise((done) => {
    const child = spawn("python3", jail, { cwd, env: clean, stdio: ["pipe", "pipe", "pipe"], detached: true });
    running.add(child.pid);
    let out = "", err = "", late = false, line = "";
    const left = [...prompts];
    const next = () => {
      const text = left.shift();
      if (text === undefined) child.stdin.end();
      else child.stdin.write(`${JSON.stringify({ type: "user", message: { role: "user", content: text } })}\n`);
    };
    child.stdin.on("error", () => { /* it stopped first; the exit code says so */ });
    next();
    child.stdout.setEncoding("utf8");
    child.stdout.on("data", (chunk) => {
      out += chunk;
      const lines = (line + chunk).split("\n");
      line = lines.pop();
      for (const one of lines) if (one.includes('"type":"result"') && JSON.parse(one).type === "result") next();
    });
    child.stderr.on("data", (chunk) => (err += chunk));
    const timer = setTimeout(() => {
      late = true;
      try { process.kill(-child.pid, "SIGKILL"); } catch { /* already gone */ }
    }, timeout);
    child.on("close", (code) => {
      running.delete(child.pid);
      clearTimeout(timer);
      // Whatever the agent left running goes with it.
      try { process.kill(-child.pid, "SIGKILL"); } catch { /* already gone */ }
      if (box) stopUnder(box.dir);
      done({ code, out, err, late });
    });
  });
}

export function cleanUp() {
  for (const kind of ["template", "run", "launcher"]) rmSync(join(WORK, `${kind}-${process.pid}`), { recursive: true, force: true });
}
