import { spawnSync } from "node:child_process";
import { checkPlan } from "./check-plan.mjs";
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
