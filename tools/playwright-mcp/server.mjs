#!/usr/bin/env node
// Minimal MCP server exposing Playwright controls for Codex
// Tools: info, run, report, ui

import { spawn } from "node:child_process";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { resolve, join } from "node:path";

const CWD = process.cwd();

function send(msg) {
  process.stdout.write(JSON.stringify(msg) + "\n");
}

function ok(id, result) {
  send({ jsonrpc: "2.0", id, result });
}

function err(id, code, message, data) {
  send({ jsonrpc: "2.0", id, error: { code, message, data } });
}

function listProjects() {
  try {
    const cfgPath = resolve(CWD, "playwright.config.ts");
    const src = readFileSync(cfgPath, "utf8");
    const names = Array.from(src.matchAll(/name:\s*'([^']+)'/g)).map(
      (m) => m[1],
    );
    return { testDir: "./tests", projects: Array.from(new Set(names)) };
  } catch {
    return { testDir: "./tests", projects: [] };
  }
}

function lastHtmlReportDir() {
  const reportRoot = resolve(CWD, "playwright-report");
  try {
    const items = readdirSync(reportRoot).map((name) => ({
      name,
      path: join(reportRoot, name),
      mtime: statSync(join(reportRoot, name)).mtimeMs,
    }));
    const latest = items.sort((a, b) => b.mtime - a.mtime)[0];
    return latest ? latest.path : reportRoot;
  } catch {
    return null;
  }
}

function runPlaywright(args = [], id, returnReport = true) {
  const cmd = process.platform === "win32" ? "npx.cmd" : "npx";
  const child = spawn(cmd, ["playwright", "test", ...args], {
    cwd: CWD,
    env: process.env,
    stdio: ["ignore", "pipe", "pipe"],
  });

  let stdout = "";
  let stderr = "";
  child.stdout.on("data", (d) => (stdout += d.toString()));
  child.stderr.on("data", (d) => (stderr += d.toString()));

  child.on("close", (code) => {
    const report = returnReport ? lastHtmlReportDir() : null;
    ok(id, { code, stdout, stderr, report });
  });
}

function openUI(args = [], id) {
  const cmd = process.platform === "win32" ? "npx.cmd" : "npx";
  const child = spawn(cmd, ["playwright", "test", "--ui", ...args], {
    cwd: CWD,
    env: process.env,
    stdio: ["ignore", "pipe", "pipe"],
  });

  ok(id, { message: "Playwright UI launching", pid: child.pid });
}

// MCP handshake
send({
  jsonrpc: "2.0",
  method: "initialize",
  params: {
    serverInfo: { name: "playwright-mcp", version: "0.1.0" },
    capabilities: { tools: {} },
  },
});

process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => {
  chunk
    .trim()
    .split("\n")
    .filter(Boolean)
    .forEach((line) => {
      let msg;
      try {
        msg = JSON.parse(line);
      } catch {
        return;
      }
      const { id, method, params } = msg;
      try {
        switch (method) {
          case "tools/list": {
            ok(id, {
              tools: [
                {
                  name: "playwright.info",
                  description: "Get Playwright testDir and projects",
                  inputSchema: { type: "object", properties: {} },
                },
                {
                  name: "playwright.run",
                  description: "Run Playwright tests",
                  inputSchema: {
                    type: "object",
                    properties: {
                      grep: { type: "string" },
                      project: { type: "string" },
                      headed: { type: "boolean" },
                    },
                  },
                },
                {
                  name: "playwright.ui",
                  description: "Open Playwright UI",
                  inputSchema: {
                    type: "object",
                    properties: {
                      project: { type: "string" },
                    },
                  },
                },
                {
                  name: "playwright.report",
                  description: "Get path to last HTML report",
                  inputSchema: { type: "object", properties: {} },
                },
              ],
            });
            break;
          }
          case "tools/call": {
            const { name, arguments: args = {} } = params ?? {};
            if (name === "playwright.info") {
              ok(id, listProjects());
              return;
            }
            if (name === "playwright.report") {
              ok(id, { report: lastHtmlReportDir() });
              return;
            }
            if (name === "playwright.run") {
              const cli = [];
              if (args.project) cli.push("--project", String(args.project));
              if (args.grep) cli.push("--grep", String(args.grep));
              if (args.headed) cli.push("--headed");
              runPlaywright(cli, id);
              return;
            }
            if (name === "playwright.ui") {
              const cli = [];
              if (args.project) cli.push("--project", String(args.project));
              openUI(cli, id);
              return;
            }
            err(id, -32601, "Unknown tool", { name });
            break;
          }
          default: {
            // Respond OK for pings or unknowns to avoid blocking
            if (id) ok(id, { ok: true });
          }
        }
      } catch (e) {
        err(id, -32000, "Server error", { message: e?.message });
      }
    });
});
