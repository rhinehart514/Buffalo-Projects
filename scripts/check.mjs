import { spawnSync } from "node:child_process";
import { checkPlan } from "./check-plan.mjs";

const profile = process.argv.includes("--deep")
  ? "deep"
  : process.argv.includes("--deep-extra")
    ? "deep-extra"
    : process.argv.includes("--hygiene")
    ? "hygiene"
    : "check";
for (const step of checkPlan(profile)) {
  process.stdout.write(`\n> ${step.name}\n`);
  const [command, args] = step.run;
  const result = spawnSync(command, args, {
    cwd: new URL("..", import.meta.url),
    stdio: "inherit",
  });
  if (result.status !== 0) {
    process.exitCode = result.status ?? 1;
    break;
  }
}
