import { spawnSync } from "node:child_process";
import { checkPlan } from "./check-plan.mjs";
import { runTogether } from "./run-steps.mjs";
import { readFileSync } from "node:fs";

const wanted = readFileSync(new URL("../.nvmrc", import.meta.url), "utf8").trim();
if (process.version.slice(1) !== wanted) {
  console.error(`check: this repo needs Node ${wanted}, not ${process.version}. Run it through mise: mise exec -- pnpm check`);
  process.exit(1);
}

const profile = process.argv.includes("--deep")
  ? "deep"
  : process.argv.includes("--deep-extra")
    ? "deep-extra"
    : process.argv.includes("--hygiene")
    ? "hygiene"
    : "check";
const cwd = new URL("..", import.meta.url);
const steps = checkPlan(profile);
if (profile === "check") {
  // The typecheck rebuilds the packages and the MCP card that the other steps
  // read, so it goes first; the rest only read, so they run together.
  const typecheck = steps.filter((step) => step.name === "typecheck");
  const rest = steps.filter((step) => step.name !== "typecheck");
  const failed = [
    ...(await runTogether(typecheck, { cwd, limit: 1 })),
    ...(await runTogether(rest, { cwd })),
  ];
  if (failed.length > 0) {
    process.stderr.write(`\ncheck: FAILED: ${failed.join(", ")}\n`);
    process.exitCode = 1;
  } else {
    process.stdout.write(`\ncheck: all ${steps.length} steps passed\n`);
  }
} else {
  for (const step of steps) {
    process.stdout.write(`\n> ${step.name}\n`);
    const [command, args] = step.run;
    const result = spawnSync(command, args, { cwd, stdio: "inherit" });
    if (result.status !== 0) {
      process.exitCode = result.status ?? 1;
      break;
    }
  }
}
