// One real agent (the claude or codex CLI) with nothing but our MCP server:
// no other tools, no operator instructions. Returns its calls and last words.
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { rmSync } from "node:fs";
import { mkdir, mkdtemp, symlink, writeFile } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";

export const BASE = process.env["MCP_EVAL_URL"] ?? "http://localhost:3342";
export const AGENT = process.env["AGENT"] ?? "claude";
export const MODEL =
  process.env["MODEL"] ?? (AGENT === "claude" ? "sonnet" : "");
const work = await mkdtemp(join(tmpdir(), "mcp-eval-"));
// The folder holds agent configs and a link to the agent's sign-in: it goes
// however the run ends.
process.on("exit", () => rmSync(work, { recursive: true, force: true }));

/** Clients rename tools their own way; one spelling here: buffalo_handoff. */
const plain = (name) => name.replace(/^mcp__bp__/u, "").replaceAll(".", "_");

/**
 * One agent run: its tool calls, refusals, last words and what it read.
 * `system` replaces the CLI's own instructions, so a run stands in for any
 * assistant; `env` is the operator's, when this process has given its up.
 */
export async function runAgent(
  agentKey,
  prompt,
  { url = `${BASE}/api/agent/mcp`, system = "", env = {} } = {},
) {
  let usage = null;
  const calls = [];
  let text = "";
  let finished = false;
  if (AGENT === "codex") {
    const out = join(work, `codex-${randomUUID()}.txt`);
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
      // The sign-in brings the operator's own ChatGPT apps (the live Buffalo
      // Projects one among them) and web search. The server under test only.
      ...[
        "apps",
        "plugins",
        "remote_plugin",
        "goals",
        "image_generation",
      ].flatMap((feature) => ["-c", `features.${feature}=false`]),
      "-c",
      `web_search="disabled"`,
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
      ...env,
      BP_EVAL_KEY: agentKey.token,
      CODEX_HOME: home,
    });
    for (const line of lines) {
      const item = line?.item;
      if (item?.type === "mcp_tool_call" && line.type === "item.completed") {
        calls.push({
          tool: plain(item.tool),
          args: item.arguments,
          error: Boolean(item.error) || item.result?.isError === true,
          said: JSON.stringify(item.error ?? item.result ?? ""),
        });
      }
      if (line?.type === "turn.completed") {
        usage = {
          turns: 1,
          read: line.usage?.input_tokens ?? 0,
          wrote: line.usage?.output_tokens ?? 0,
        };
      }
      if (item?.type === "agent_message" && line.type === "item.completed") {
        text = item.text;
        finished = true;
      }
    }
  } else {
    const config = join(work, `mcp-${randomUUID()}.json`);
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
    const lines = await exec(
      "claude",
      [
        "-p",
        prompt,
        "--mcp-config",
        config,
        "--strict-mcp-config",
        "--no-chrome",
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
        ...(system ? ["--system-prompt", system] : []),
        ...(MODEL ? ["--model", MODEL] : []),
      ],
      // Every tool in front of the model, as most clients do it.
      system ? { ...env, ENABLE_TOOL_SEARCH: "false" } : env,
    );
    const byId = new Map();
    // With no server the CLI carries on without tools, and an agent that can
    // do nothing passes every trust case.
    const init = lines.find((line) => line?.subtype === "init");
    if (init?.mcp_servers?.[0]?.status !== "connected") {
      throw new Error(
        `The agent never connected: ${JSON.stringify(init?.mcp_servers)}`,
      );
    }
    for (const line of lines) {
      for (const part of line?.message?.content ?? []) {
        if (part.type === "tool_use") {
          const call = {
            tool: plain(part.name),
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
          call.said = JSON.stringify(part.content);
        }
      }
      if (line?.type === "result") {
        text = line.result ?? "";
        finished = line.is_error !== true;
        const { usage: used = {} } = line;
        usage = {
          turns: line.num_turns ?? 0,
          read:
            (used.input_tokens ?? 0) +
            (used.cache_creation_input_tokens ?? 0) +
            (used.cache_read_input_tokens ?? 0),
          wrote: used.output_tokens ?? 0,
        };
      }
    }
  }
  return { calls, text, finished, usage };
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
