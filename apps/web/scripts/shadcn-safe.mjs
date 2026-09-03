import { spawnSync } from "node:child_process";

const [mode, component, diffPath, ...extraArguments] = process.argv.slice(2);

function fail(message) {
  console.error(message);
  process.exitCode = 1;
}

if (!component || extraArguments.length > 0) {
  fail(
    "Usage: pnpm ui:inspect <component> or pnpm ui:diff <component> [component-file]",
  );
} else if (
  !["inspect", "diff"].includes(mode) ||
  (mode === "inspect" && diffPath) ||
  [component, diffPath].some((argument) => argument?.startsWith("-"))
) {
  fail("Only safe shadcn inspect and diff operations are supported.");
} else {
  const shadcnArguments = ["add", component];
  if (mode === "inspect") {
    shadcnArguments.push("--dry-run");
  } else {
    shadcnArguments.push("--diff");
    if (diffPath) {
      shadcnArguments.push(diffPath);
    }
  }

  const result = spawnSync("shadcn", shadcnArguments, {
    stdio: "inherit",
  });
  if (result.error) {
    fail(`Could not run the pinned shadcn CLI: ${result.error.message}`);
  } else {
    process.exitCode = result.status ?? 1;
  }
}
