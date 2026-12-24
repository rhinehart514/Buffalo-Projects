import { spawn } from "node:child_process";
import { availableParallelism } from "node:os";

/** Leaves cores for the editor, dev servers and other checkouts running the same gate. */
export const stepLimit = (cores = availableParallelism()) =>
  Math.min(4, Math.max(1, Math.floor(cores / 2)));

function runCaptured({ run: [command, args] }, { cwd }) {
  return new Promise((done) => {
    const chunks = [];
    const child = spawn(command, args, { cwd, stdio: ["ignore", "pipe", "pipe"] });
    child.stdout.on("data", (chunk) => chunks.push(chunk));
    child.stderr.on("data", (chunk) => chunks.push(chunk));
    child.on("error", (error) => done({ status: 1, output: String(error) }));
    child.on("close", (code) =>
      done({ status: code ?? 1, output: Buffer.concat(chunks).toString("utf8") }),
    );
  });
}

/**
 * Runs steps that don't depend on each other, `limit` at a time, and prints
 * each one's output whole when it ends. Every step runs even when one fails,
 * so one run shows everything there is to fix. Returns the failed names.
 */
export async function runTogether(
  steps,
  { cwd, limit = stepLimit(), run = runCaptured, write = (text) => process.stdout.write(text) },
) {
  const queue = [...steps];
  const failed = new Set();
  const worker = async () => {
    for (let step = queue.shift(); step; step = queue.shift()) {
      const started = Date.now();
      const { status, output } = await run(step, { cwd });
      const seconds = ((Date.now() - started) / 1000).toFixed(1);
      if (status !== 0) failed.add(step.name);
      write(`\n> ${step.name} (${status === 0 ? "passed" : "FAILED"} in ${seconds}s)\n${output}`);
    }
  };
  await Promise.all(Array.from({ length: limit }, worker));
  return steps.map((step) => step.name).filter((name) => failed.has(name));
}
