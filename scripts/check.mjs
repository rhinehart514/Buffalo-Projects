import { spawnSync } from "node:child_process";
import { checkPlan } from "./check-plan.mjs";

for (const step of checkPlan(
  process.argv.includes("--deep") ? "deep" : "check",
)) {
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
