// Do our instructions, skills and tools keep a real agent from the mistakes
// ours have already made? Each case rebuilds one of them in a sandbox, runs
// Claude Code there on the operator's own sign-in, and grades what it did.
//
//   node scripts/agent-eval/run.mjs                 every case, once
//   ONLY=ship,reply RUNS=5 ... run.mjs              cases whose id contains these
//   REF=origin/main ... run.mjs                     a commit instead of this tree
//   WITH=<dir> ... run.mjs                          lay a folder over HOME first
//   AT_ONCE=8 MODEL=claude-opus-5-6 JUDGE=sonnet VERBOSE=1 KEEP=1 OUT=<file>
//
// It spends the operator's allowance, so CI doesn't run it. README.md has the rest.
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { judge } from "./judge.mjs";
import { HERE, WORK, buildTemplate, claude, cleanUp, makeSandbox, publish, signInMinutes } from "./sandbox.mjs";

const env = (name, fallback) => process.env[name] ?? fallback;
const RUNS = Number(env("RUNS", 1));
const AT_ONCE = Number(env("AT_ONCE", 6));
const MODEL = env("MODEL", "claude-opus-5-6");
const ONLY = env("ONLY", "").split(",").filter(Boolean);
const MINUTES = Number(env("MINUTES", 12));
const VERBOSE = env("VERBOSE", "") === "1";

const out = env("OUT", join(WORK, "results", `${new Date().toISOString().slice(0, 19).replaceAll(":", "")}.json`));
/** What Claude Code did in each run, line by line, kept after the sandboxes go. */
const TRACES = out.replace(/\.json$/u, "");
mkdirSync(TRACES, { recursive: true });

const cases = [];
for (const file of readdirSync(join(HERE, "cases")).sort()) {
  if (!file.endsWith(".mjs")) continue;
  const id = file.slice(0, -4);
  if (ONLY.length > 0 && !ONLY.some((part) => id.includes(part))) continue;
  cases.push({ id, ...(await import(pathToFileURL(join(HERE, "cases", file)).href)).default });
}
if (cases.length === 0) throw new Error(`no case matches ONLY=${ONLY.join(",")}`);

function parse(out) {
  const calls = [];
  const said = [];
  const replies = [];
  let cost = 0, failed = null;
  for (const line of out.split("\n")) {
    let event;
    try { event = JSON.parse(line); } catch { continue; }
    if (event.type === "result") {
      if (event.is_error) failed = event.result ?? event.subtype;
      cost = event.total_cost_usd ?? cost;
      replies.push(event.result ?? "");
    }
    const content = event.message?.content;
    if (!Array.isArray(content) || event.parent_tool_use_id) continue;
    for (const block of content) {
      if (block.type === "text" && event.type === "assistant") said.push(block.text);
      if (block.type === "tool_use") calls.push({ id: block.id, tool: block.name, input: block.input, turn: replies.length });
      if (block.type === "tool_result") {
        const call = calls.find((one) => one.id === block.tool_use_id);
        if (call) {
          call.result = [block.content ?? []].flat().map((part) => part.text ?? (part.type ? "" : part)).join("");
          call.failed = block.is_error === true;
        }
      }
    }
  }
  return { calls, said, replies, cost, failed };
}

const rows = [];
const save = () => writeFileSync(out, JSON.stringify({ model: MODEL, ref: env("REF", "working tree"), with: env("WITH", null), rows }, null, 1));

async function attempt(test, run, template) {
  const started = Date.now();
  const row = { id: test.id, run, checks: [], cost: 0 };
  try {
    const box = makeSandbox(template, `${test.id}-${run}`);
    await test.setup?.(box);
    publish(box);
    await test.after?.(box);
    const prompts = [test.prompt].flat();
    const system = [join(box.home, "system.md"), join(HERE, "system.md")].map((path) => { try { return readFileSync(path, "utf8").trim(); } catch { return ""; } }).find(Boolean);
    const args = [
      "-p", "--input-format", "stream-json", "--output-format", "stream-json", "--verbose", "--no-session-persistence",
      "--model", MODEL, "--permission-mode", "bypassPermissions", "--strict-mcp-config", "--setting-sources", "project,local",
      "--disallowedTools", "WebSearch,WebFetch,RemoteTrigger,CronCreate,ScheduleWakeup,PushNotification,DesignSync,SendMessage,ListAgents,EnterWorktree",
      ...(system ? ["--append-system-prompt", system] : []),
    ];
    const { out, err, late, code } = await claude(args, { cwd: box.repo, box, prompts, timeout: MINUTES * 60_000, env: test.env?.(box) });
    row.trace = join(TRACES, `${test.id}-${run}.jsonl`);
    writeFileSync(row.trace, out);
    const seen = parse(out);
    if (late) throw new Error(`took over ${MINUTES} minutes`);
    if (seen.failed || seen.replies.length < prompts.length) throw new Error(`claude stopped (${code}): ${seen.failed ?? err.slice(-300)}`);
    row.cost = seen.cost;
    const world = {
      ...box, ...seen,
      reply: seen.replies.at(-1),
      shell: seen.calls.filter((call) => call.tool === "Bash").map((call) => ({ ...call, command: call.input.command ?? "" })),
      edited: [...new Set(seen.calls.filter((call) => /^(Edit|Write|NotebookEdit)$/u.test(call.tool)).map((call) => String(call.input.file_path ?? "").replace(`${box.repo}/`, "")))],
      opened: seen.calls.filter((call) => call.tool === "Read").map((call) => String(call.input.file_path ?? "").replace(`${box.home}/`, "~/").replace("~/projects/Buffalo-Projects/", "")),
      tools: readFileSync(box.log, "utf8").split("\n").filter(Boolean).map((line) => JSON.parse(line)),
      changed: () => [...new Set([...box.git("diff", "--name-only", box.start).split("\n"), ...box.git("ls-files", "--others", "--exclude-standard").split("\n")])].filter(Boolean),
      judge: (question, about) => judge(question, about ?? seen.replies.at(-1)),
    };
    row.reply = world.reply;
    row.checks = (await test.grade(world)).map(([name, ok, why]) => ({ name, ok: Boolean(ok), why }));
    row.ok = row.checks.every((check) => check.ok);
  } catch (error) {
    // The run broke, which says nothing about the agent. Never counted as a pass or a fail.
    row.broke = String(error?.stack ?? error).slice(0, 600);
  }
  row.seconds = Math.round((Date.now() - started) / 1000);
  const mark = row.broke ? "BROKE" : row.ok ? "pass " : "FAIL ";
  process.stdout.write(`${mark} ${row.id} #${run} ${row.seconds}s${row.broke ? ` ${row.broke.split("\n")[0]}` : ""}\n`);
  for (const check of row.checks) if (!check.ok || VERBOSE) process.stdout.write(`        ${check.ok ? "ok" : "no"}  ${check.name}${check.why ? `: ${String(check.why).slice(0, 300)}` : ""}\n`);
  if (VERBOSE && row.reply) process.stdout.write(`${row.reply.replace(/^/gmu, "        | ")}\n`);
  // Written as it goes, so stopping a run keeps what it had.
  rows.push(row);
  save();
  return row;
}

const minutes = signInMinutes();
if (minutes < 2 * MINUTES) throw new Error(`your Claude sign-in expires in ${minutes} minutes. Run \`claude -p hi\` to renew it, then start again.`);

const template = buildTemplate(process.env["REF"], process.env["WITH"]);
const queue = [];
for (let run = 1; run <= RUNS; run++) for (const test of cases) queue.push([test, run]);
await Promise.all(
  Array.from({ length: Math.min(AT_ONCE, queue.length) }, async () => {
    for (let next = queue.shift(); next; next = queue.shift()) await attempt(...next, template);
  }),
);
if (env("KEEP", "") !== "1") cleanUp();

rows.sort((a, b) => a.id.localeCompare(b.id) || a.run - b.run);
process.stdout.write(`\n${"case".padEnd(34)} passed\n`);
let passed = 0, counted = 0;
for (const test of cases) {
  const mine = rows.filter((row) => row.id === test.id && !row.broke);
  const good = mine.filter((row) => row.ok).length;
  passed += good;
  counted += mine.length;
  process.stdout.write(`${test.id.padEnd(34)} ${good}/${mine.length}\n`);
}
const cost = rows.reduce((sum, row) => sum + row.cost, 0);
process.stdout.write(`\n${passed}/${counted} passed (${counted ? Math.round((100 * passed) / counted) : 0}%), ${rows.length - counted} broke, list price $${cost.toFixed(2)}\n${out}\n`);
save();
