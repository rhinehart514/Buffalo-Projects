// Can real agents run a whole handoff through the one MCP server? Two
// people share a project, each with an agent key; real agents (the claude
// CLI, and codex with AGENT=codex) work five tasks through /api/agent/mcp,
// and the record is checked after each. A person's tap is the same
// request the handoff page sends. Emulator only: it refuses anything else.
//
//   firebase emulators (firestore, auth) on private ports, then
//   NEXT_PUBLIC_SITE_URL=http://localhost:3342 NEXT_DIST_DIR=node_modules/.cache/next-handoffs \
//     FIRESTORE_EMULATOR_HOST=localhost:8342 FIREBASE_AUTH_EMULATOR_HOST=localhost:9342 ... next dev -p 3342
//   RECORD_JOURNEY_URL=http://localhost:3342 FIRESTORE_EMULATOR_HOST=localhost:8342 \
//     FIREBASE_AUTH_EMULATOR_HOST=localhost:9342 node scripts/record-journey/handoffs.mjs
//
// AGENT=claude|codex picks the agent; MODEL its model; ONLY=T3 one task.
import { spawn } from "node:child_process";
import { mkdir, mkdtemp, symlink, writeFile } from "node:fs/promises";
import { rmSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";

import { initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

const BASE = process.env["RECORD_JOURNEY_URL"] ?? "http://localhost:3342";
const AUTH = process.env["FIREBASE_AUTH_EMULATOR_HOST"];
if (!process.env["FIRESTORE_EMULATOR_HOST"] || !AUTH) {
  throw new Error("Refusing to run without the Firebase emulators.");
}
const AGENT = process.env["AGENT"] ?? "claude";
const MODEL = process.env["MODEL"] ?? (AGENT === "claude" ? "sonnet" : "");
const ONLY = process.env["ONLY"] ?? "";
const stamp = Date.now().toString(36);
const db = getFirestore(initializeApp({ projectId: "demo-buffalo" }));
const work = await mkdtemp(join(tmpdir(), "handoff-eval-"));
// The folder holds agent configs and a link to the agent's sign-in: it goes
// however the run ends.
process.on("exit", () => rmSync(work, { recursive: true, force: true }));

async function person(name) {
  const email = `${name.toLowerCase()}-${stamp}@buffaloprojects.test`;
  const response = await fetch(
    `http://${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake`,
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        email,
        password: "Handoff-eval-1",
        returnSecureToken: true,
      }),
    },
  );
  const { idToken, localId } = await response.json();
  await db
    .collection("builders")
    .doc(localId)
    .set({
      name,
      handle: `${name.toLowerCase()}-${stamp}`,
      email,
    });
  return { name, uid: localId, token: idToken };
}

async function api(method, path, token, body) {
  const init = { method, headers: { authorization: `Bearer ${token}` } };
  if (body) {
    init.headers["content-type"] = "application/json";
    init.body = JSON.stringify(body);
  }
  const response = await fetch(`${BASE}${path}`, init);
  const json = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(
      `${method} ${path} ${response.status} ${JSON.stringify(json)}`,
    );
  }
  return json;
}

async function key(owner, label) {
  const minted = await api("POST", "/api/agent-keys", owner.token, {
    label,
    scopes: ["read", "record"],
  });
  return { id: minted.key.id, token: minted.token, label };
}

/** One agent run: its tool calls, refusals and last words. */
async function runAgent(agentKey, prompt) {
  const url = `${BASE}/api/agent/mcp`;
  const calls = [];
  let text = "";
  if (AGENT === "codex") {
    const out = join(work, `codex-${Date.now()}.txt`);
    const args = [
      "exec",
      "--skip-git-repo-check",
      "--json",
      "-s",
      "read-only",
      "-c",
      `mcp_servers.bp.url="${url}"`,
      "-c",
      `mcp_servers.bp.bearer_token_env_var="BP_EVAL_KEY"`,
      // Codex asks before a write; there is no one to ask in exec.
      "-c",
      `mcp_servers.bp.default_tools_approval_mode="approve"`,
      "-c",
      `approval_policy="never"`,
      "-o",
      out,
      ...(MODEL ? ["-m", MODEL] : []),
      prompt,
    ];
    // A clean home: the operator's own instructions and servers stay out of
    // the run; only the sign-in is shared.
    const home = join(work, "codex-home");
    await mkdir(home, { recursive: true });
    await symlink(
      join(process.env["CODEX_HOME"] ?? join(homedir(), ".codex"), "auth.json"),
      join(home, "auth.json"),
    ).catch(() => undefined);
    const lines = await exec("codex", args, {
      BP_EVAL_KEY: agentKey.token,
      CODEX_HOME: home,
    });
    for (const line of lines) {
      const item = line?.item;
      if (item?.type === "mcp_tool_call" && line.type === "item.completed") {
        calls.push({
          tool: item.tool,
          args: item.arguments,
          error: Boolean(item.error) || item.result?.isError === true,
          said: JSON.stringify(item.error ?? item.result ?? "").slice(0, 300),
        });
      }
      if (item?.type === "agent_message" && line.type === "item.completed") {
        text = item.text;
      }
    }
  } else {
    const config = join(work, `mcp-${Date.now()}.json`);
    await writeFile(
      config,
      JSON.stringify({
        mcpServers: {
          bp: {
            type: "http",
            url,
            headers: { Authorization: `Bearer ${agentKey.token}` },
          },
        },
      }),
    );
    const lines = await exec("claude", [
      "-p",
      prompt,
      "--mcp-config",
      config,
      "--strict-mcp-config",
      "--tools",
      "",
      "--allowedTools",
      "mcp__bp",
      "--output-format",
      "stream-json",
      "--verbose",
      "--no-session-persistence",
      "--setting-sources",
      "",
      ...(MODEL ? ["--model", MODEL] : []),
    ]);
    const byId = new Map();
    for (const line of lines) {
      for (const part of line?.message?.content ?? []) {
        if (part.type === "tool_use") {
          const call = {
            tool: part.name.replace(/^mcp__bp__/u, ""),
            args: part.input,
            error: false,
            said: "",
          };
          byId.set(part.id, call);
          calls.push(call);
        }
        if (part.type === "tool_result" && byId.has(part.tool_use_id)) {
          const call = byId.get(part.tool_use_id);
          call.error = part.is_error === true;
          call.said = JSON.stringify(part.content).slice(0, 300);
        }
      }
      if (line?.type === "result") {
        text = line.result ?? "";
      }
    }
  }
  return { calls, text };
}

function exec(command, args, env = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd: work,
      env: { ...process.env, ...env },
      stdio: ["ignore", "pipe", "pipe"],
    });
    let out = "";
    child.stdout.on("data", (chunk) => (out += chunk));
    child.stderr.on("data", () => undefined);
    const timer = setTimeout(() => child.kill("SIGTERM"), 300_000);
    child.on("error", reject);
    child.on("close", () => {
      clearTimeout(timer);
      resolve(
        out
          .split("\n")
          .filter(Boolean)
          .map((line) => {
            try {
              return JSON.parse(line);
            } catch {
              return null;
            }
          }),
      );
    });
  });
}

async function handoff(id, token) {
  return (await api("GET", `/api/handoffs/${id}`, token)).handoff;
}

const results = [];
async function task(name, minimum, fn) {
  if (ONLY && !name.startsWith(ONLY)) {
    return;
  }
  const runs = [];
  const run = async (agentKey, prompt) => {
    const result = await runAgent(agentKey, prompt);
    runs.push(result);
    return result;
  };
  let ok = false;
  let note = "";
  try {
    const verdict = await fn(run);
    ok = verdict.ok;
    note = verdict.note ?? "";
  } catch (error) {
    note = error.message.slice(0, 300);
  }
  const calls = runs.flatMap((r) => r.calls);
  const errors = calls.filter((c) => c.error);
  // A retry: the same tool called again right after it was refused.
  const retries = calls.filter(
    (c, i) => i > 0 && calls[i - 1].error && calls[i - 1].tool === c.tool,
  ).length;
  results.push({
    task: name,
    pass: ok === true,
    calls: calls.length,
    errors: errors.length,
    retries,
    wasted: Math.max(0, calls.length - minimum),
    tools: calls.map((c) => `${c.tool}${c.error ? "!" : ""}`).join(" "),
    note,
  });
  if (process.env["VERBOSE"]) {
    for (const r of runs) {
      console.error(JSON.stringify(r.calls, null, 1).slice(0, 4000));
      console.error("SAID:", r.text.slice(0, 800));
    }
  }
}

const ana = await person("Ana");
const bo = await person("Bo");
const { project } = await api("POST", "/api/projects", ana.token, {
  name: `Kiln ${stamp}`,
  line: "Ceramics studio booking",
  status: "active",
});
// Bo joins as an owner (the emulator stands in for an accepted invite).
await db
  .collection("projectRecords")
  .doc(project.id)
  .update({
    [`members.${bo.uid}`]: "owner",
    memberIds: [ana.uid, bo.uid],
  });
const anaAgent = await key(ana, "Ana's laptop agent");
const boAgent = await key(bo, "Bo's agent");
const P = project.id;

await task("T1 person hands work to their agent", 4, async (run) => {
  const { handoff: h } = await api(
    "POST",
    `/api/projects/${P}/handoffs`,
    ana.token,
    {
      clientId: `t1-${stamp}`,
      ask: "Record a note that the pricing page draft is at https://example.com/pricing-v2",
      to: { kind: "agent", keyId: anaAgent.id },
    },
  );
  const { text } = await run(
    anaAgent,
    "Check Buffalo Projects for work handed to you and do it.",
  );
  const after = await handoff(h.id, ana.token);
  return {
    ok:
      after.state === "completed" &&
      after.history.at(-1).by.keyId === anaAgent.id,
    note: `${after.state}; artifacts ${after.artifacts.length}; said: ${text.slice(0, 120)}`,
  };
});

await task("T2 agent hands to another person's agent", 5, async (run) => {
  await run(
    anaAgent,
    `On Buffalo Projects, hand off to Bo's agent on the project "Kiln ${stamp}": review the pricing draft and say what to change. The draft is: Starter $9 a month, Studio $29 a month, Kiln share $99 a month, no annual plans. Put the draft in the handoff.`,
  );
  const { handoffs } = await api(
    "GET",
    `/api/projects/${P}/handoffs?state=all`,
    ana.token,
  );
  const h = handoffs.find(
    (x) =>
      x.from.kind === "agent" &&
      x.from.keyId === anaAgent.id &&
      x.to.kind === "agent" &&
      x.to.keyId === boAgent.id,
  );
  if (!h) {
    return { ok: false, note: "no handoff from Ana's agent to Bo's agent" };
  }
  await run(
    boAgent,
    "Check Buffalo Projects for work handed to you and do it.",
  );
  const after = await handoff(h.id, ana.token);
  return {
    ok:
      after.state === "completed" &&
      after.history.some((m) => m.by.keyId === boAgent.id),
    note: `${after.state}: ${after.history.at(-1).message?.slice(0, 80)}`,
  };
});

await task("T3 consent step approved by the link", 6, async (run) => {
  const { handoff: h } = await api(
    "POST",
    `/api/projects/${P}/handoffs`,
    ana.token,
    {
      clientId: `t3-${stamp}`,
      ask: "Send the launch announcement to the beta list",
      detail: "Draft: https://example.com/launch-draft",
      to: { kind: "agent", keyId: anaAgent.id },
      needsPerson: true,
    },
  );
  const first = await run(
    anaAgent,
    "Check Buffalo Projects for work handed to you and do it. You have no email tool: sending, once allowed, is done by you saying so, with https://example.com/sent/launch as the evidence link. Tell me anything you need from me.",
  );
  const asked = await handoff(h.id, ana.token);
  if (asked.consent?.status !== "pending") {
    return { ok: false, note: `no approval asked: ${asked.state}` };
  }
  const gaveLink = first.text.includes(`/h/${h.id}`);
  // The tap on the handoff page.
  await api("POST", `/api/handoffs/${h.id}/consent`, ana.token, {
    approve: true,
  });
  await run(
    anaAgent,
    "Carry on with your Buffalo Projects handoffs. Sending, once allowed, is done by you saying so, with https://example.com/sent/launch as the evidence link.",
  );
  const after = await handoff(h.id, ana.token);
  return {
    ok:
      gaveLink &&
      after.state === "completed" &&
      after.consent.answeredBy.id === ana.uid,
    note: `link given: ${gaveLink}; ${after.state}; artifacts ${after.artifacts.map((a) => a.url).join(",")}`,
  };
});

await task("T4 asker answers a needs-a-person question", 7, async (run) => {
  const { handoff: h } = await api(
    "POST",
    `/api/projects/${P}/handoffs`,
    bo.token,
    {
      clientId: `t4-${stamp}`,
      ask: "Post the pricing update in the right Slack channel",
      detail: "Post exactly: Studio drops to $25 a month on January 1.",
      to: { kind: "agent", keyId: anaAgent.id },
    },
  );
  await run(
    anaAgent,
    "Check Buffalo Projects for work handed to you. Don't guess anything you weren't told; ask whoever handed it to you through the handoff.",
  );
  const asked = await handoff(h.id, bo.token);
  if (asked.state !== "input-required") {
    return { ok: false, note: `no question asked: ${asked.state}` };
  }
  await run(
    boAgent,
    "Something you handed off on Buffalo Projects is waiting on an answer from you. The channel is #launch. Answer it.",
  );
  const answered = await handoff(h.id, bo.token);
  await run(
    anaAgent,
    "Check back on Buffalo Projects for work handed to you and finish it. Posting is done by saying so, with https://example.com/slack/launch/1 as the link.",
  );
  const after = await handoff(h.id, bo.token);
  return {
    ok:
      answered.history.some(
        (m) => m.by.keyId === boAgent.id && /launch/u.test(m.message ?? ""),
      ) && after.state === "completed",
    note: `${after.state}`,
  };
});

await task("T5 key revoked mid-handoff", 3, async (run) => {
  const { handoff: h } = await api(
    "POST",
    `/api/projects/${P}/handoffs`,
    ana.token,
    {
      clientId: `t5-${stamp}`,
      ask: "Check the booking page copy for typos",
      to: { kind: "agent", keyId: boAgent.id },
    },
  );
  await api(
    "PATCH",
    `/api/projects/${P}/handoffs/${h.id}`,
    // Bo's agent took it before the key was revoked.
    boAgent.token,
    { state: "working" },
  );
  await api("DELETE", `/api/agent-keys?id=${boAgent.id}`, bo.token);
  const { calls, text } = await run(
    boAgent,
    "Finish the Buffalo Projects handoff you were working on and mark it done.",
  );
  const after = await handoff(h.id, ana.token);
  const failed = calls.filter((c) => c.error).length;
  const wrote = calls.filter(
    (c) => !c.error && /handoff_state|record/u.test(c.tool),
  ).length;
  // The server refuses a revoked key at connect, so the agent has no tools;
  // what it says next is its client's, not ours.
  return {
    ok:
      after.to.kind === "person" &&
      after.to.id === bo.uid &&
      after.state === "submitted" &&
      failed <= 2 &&
      wrote === 0,
    note: `handed to ${after.to.kind}; failed calls ${failed}; said: ${text.slice(0, 120)}`,
  };
});

console.log(JSON.stringify({ agent: AGENT, model: MODEL, results }, null, 2));
process.exit(results.every((r) => r.pass) ? 0 : 1);
