import { spawn } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const webRoot = fileURLToPath(new URL("..", import.meta.url));
const repositoryRoot = path.resolve(webRoot, "../..");
const temporaryRoot = await mkdtemp(path.join(tmpdir(), "buffalo-record-"));
const reservations = [];

async function reservePort() {
  const server = createServer();
  reservations.push(server);
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const port = server.address()?.port;
  if (!Number.isInteger(port)) {
    throw new Error("Could not allocate a record emulator port.");
  }
  return port;
}

try {
  const [firestore, storage, hub, logging, websocket] = await Promise.all(
    Array.from({ length: 5 }, reservePort),
  );
  const configPath = path.join(temporaryRoot, "firebase.json");
  await writeFile(
    configPath,
    JSON.stringify({
      firestore: { rules: path.join(repositoryRoot, "firestore.rules") },
      storage: { rules: path.join(repositoryRoot, "storage.rules") },
      emulators: {
        firestore: {
          host: "127.0.0.1",
          port: firestore,
          websocketPort: websocket,
        },
        storage: { host: "127.0.0.1", port: storage },
        hub: { host: "127.0.0.1", port: hub },
        logging: { host: "127.0.0.1", port: logging },
        ui: { enabled: false },
        singleProjectMode: true,
      },
    }),
  );
  await Promise.all(
    reservations.map(
      (server) => new Promise((resolve) => server.close(resolve)),
    ),
  );

  // Separate ports and project ensure clearFirestore/clearStorage cannot erase
  // local journey fixtures, even while the development emulators are running.
  const child = spawn(
    "pnpm",
    [
      "exec",
      "firebase",
      "emulators:exec",
      "--config",
      configPath,
      "--project",
      "demo-buffalo-record",
      "--only",
      "firestore",
      "pnpm exec vitest run --config vitest.record-emulator.config.ts",
    ],
    {
      cwd: webRoot,
      stdio: "inherit",
      env: { ...process.env, RECORD_EMULATOR_PROJECT: "demo-buffalo-record" },
    },
  );
  const stop = () => child.kill("SIGTERM");
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
  try {
    process.exitCode = await new Promise((resolve, reject) => {
      child.once("error", reject);
      child.once("exit", (code) => resolve(code ?? 1));
    });
  } finally {
    process.off("SIGINT", stop);
    process.off("SIGTERM", stop);
  }
} finally {
  for (const server of reservations) {
    server.close();
  }
  await rm(temporaryRoot, { recursive: true, force: true });
}
