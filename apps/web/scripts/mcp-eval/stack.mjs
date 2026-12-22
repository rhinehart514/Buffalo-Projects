// The stack the eval runs on: Firebase emulators and the web app, on their
// own ports and build folder. Emulators only: it never reaches a real project.
import { spawn } from "node:child_process";
import { mkdtemp, writeFile } from "node:fs/promises";
import { rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

import { BASE } from "./agent.mjs";

const WEB = fileURLToPath(new URL("../..", import.meta.url));
const FIRESTORE = "localhost:8342";
const AUTH = "localhost:9342";
const LOCAL = /^(?:localhost|127\.0\.0\.1):\d+$/u;

async function until(what, url, ready) {
  for (let tries = 0; tries < 120; tries += 1) {
    const response = await fetch(url).catch(() => null);
    if (response && ready(response)) {
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  throw new Error(`${what} did not start`);
}

function start(command, args, env = {}) {
  const child = spawn(command, args, {
    cwd: WEB,
    env: { ...process.env, ...env },
    stdio: process.env["VERBOSE"] ? "inherit" : "ignore",
    detached: true,
  });
  // The whole group: both leave children of their own behind otherwise.
  process.on("exit", () => {
    try {
      process.kill(-child.pid, "SIGTERM");
    } catch {
      // Already gone.
    }
  });
}

export async function startStack() {
  if (process.env["MCP_EVAL_URL"]) {
    const firestore = process.env["FIRESTORE_EMULATOR_HOST"] ?? "";
    const auth = process.env["FIREBASE_AUTH_EMULATOR_HOST"] ?? "";
    const { host } = new URL(BASE);
    if (![firestore, auth, host].every((value) => LOCAL.test(value))) {
      throw new Error("Refusing to run without local emulators and server.");
    }
    return { db: connect(), authHost: auth };
  }
  process.env["FIRESTORE_EMULATOR_HOST"] = FIRESTORE;
  for (const signal of ["SIGINT", "SIGTERM"]) {
    process.on(signal, () => process.exit(1));
  }
  const folder = await mkdtemp(join(tmpdir(), "mcp-eval-stack-"));
  process.on("exit", () => rmSync(folder, { recursive: true, force: true }));
  const config = join(folder, "firebase.json");
  await writeFile(
    config,
    JSON.stringify({
      emulators: {
        firestore: { port: 8342 },
        auth: { port: 9342 },
        hub: { port: 4542 },
        logging: { port: 4642 },
        ui: { enabled: false },
        singleProjectMode: true,
      },
    }),
  );
  start("npx", [
    ...["--no-install", "firebase", "emulators:start", "--config", config],
    ...["--only", "firestore,auth", "--project", "demo-buffalo"],
  ]);
  await until("Firestore emulator", `http://${FIRESTORE}`, (r) => r.ok);
  await until("Auth emulator", `http://${AUTH}`, (r) => r.ok);
  start("npx", ["--no-install", "next", "dev", "--webpack", "-p", "3342"], {
    NEXT_PUBLIC_SITE_URL: BASE,
    // Every agent here calls from one address.
    MCP_IP_RATE_LIMIT_PER_MINUTE: "100000",
    NEXT_DIST_DIR: "node_modules/.cache/next-mcp-eval",
    NEXT_PUBLIC_FIREBASE_EMULATOR: "1",
    NEXT_PUBLIC_FIREBASE_PROJECT_ID: "demo-buffalo",
    FIREBASE_AUTH_EMULATOR_URL: `http://${AUTH}`,
    FIREBASE_AUTH_EMULATOR_HOST: AUTH,
  });
  await until("Web app", `${BASE}/api/agent-keys`, (r) => r.status < 500);
  return { db: connect(), authHost: AUTH };
}

function connect() {
  return getFirestore(initializeApp({ projectId: "demo-buffalo" }));
}
