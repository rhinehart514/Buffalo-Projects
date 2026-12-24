const pnpm = (name, ...args) => ({ name, run: ["pnpm", args] });

export function checkPlan(
  profile,
  // CI runs ESLint, the longest check, in its own job (ci.yml "lint").
  { workers, relatedTo = null, eslint = process.env.CHECK_ESLINT !== "off" } = {},
) {
  const related = relatedTo
    ? ["--changed", relatedTo, "--passWithNoTests"]
    : [];
  const workerLimit = workers ?? (profile === "quick" ? 4 : undefined);
  const workerArgs = workerLimit
    ? [`--maxWorkers=${workerLimit}`, "--minWorkers=1"]
    : [];
  const webUnits = pnpm(
    "web unit tests",
    "--filter",
    "@buffalo/web",
    "exec",
    "vitest",
    "run",
    "--fileParallelism",
    ...workerArgs,
    ...related,
  );
  const packageUnits = pnpm(
    "package unit tests",
    "exec",
    "vitest",
    "run",
    "--config",
    "vitest.packages.config.ts",
    ...workerArgs,
  );
  const typecheck = pnpm("typecheck", "typecheck");
  const scripts = pnpm("script tests", "test:scripts");
  const antiSlop = pnpm("anti-slop ratchet", "lint:anti-slop");
  const workspaceLint = pnpm("workspace lint", "lint:workspace");
  if (profile === "quick" || profile === "deploy") {
    return [
      typecheck,
      pnpm("lint", "lint"),
      scripts,
      webUnits,
      packageUnits,
    ].map((step) => ({
      ...step,
      isolated:
        profile === "deploy" &&
        [scripts, webUnits, packageUnits].includes(step),
    }));
  }
  if (profile === "push") {
    // The fastest catch before a PR. Tests, lint and the build run in CI on
    // the PR (ci.yml), so the hook no longer repeats them. The anti-slop
    // ratchet and lint already ran on staged files at commit. The launch
    // surface and route layouts take seconds and are what most often failed
    // a PR after a 20-minute CI run.
    return [
      typecheck,
      pnpm("launch surface", "--filter", "@buffalo/web", "verify:launch-surface"),
      pnpm(
        "route layouts",
        "--filter",
        "@buffalo/web",
        "exec",
        "node",
        "--test",
        "scripts/route-layouts.test.mjs",
      ),
      pnpm("route layout baseline", "--filter", "@buffalo/web", "routes:layouts"),
    ];
  }
  const web = (command) =>
    pnpm(`web ${command}`, "--filter", "@buffalo/web", command);
  if (profile === "hygiene") {
    // Dead code and unused dependencies: worth a nightly look, never a
    // reason to hold a release (.github/workflows/hygiene.yml).
    return [web("knip"), web("depcheck")];
  }
  if (profile === "deep-extra") {
    // What check:deep adds beside the fast checks and the unit tests, so CI
    // can run the three in parallel (ci.yml).
    return [
      pnpm("adapter tools", "test:tools"),
      pnpm("adapter packages", "verify:adapter-packages"),
      web("cycles"),
      web("test:rules"),
    ];
  }
  if (profile !== "check" && profile !== "deep")
    throw new Error(`Unknown check profile: ${profile}`);
  return [
    scripts,
    antiSlop,
    workspaceLint,
    ...(profile === "deep" ? [pnpm("adapter tools", "test:tools")] : []),
    ...(profile === "deep"
      ? [pnpm("adapter packages", "verify:adapter-packages")]
      : []),
    typecheck,
    ...(eslint ? [web("lint")] : []),
    web("style:lint"),
    web("verify:launch-surface"),
    web("verify:design-system"),
    web("lint:design-system"),
    ...(profile === "deep"
      ? // Unit tests in parallel and without coverage: the serial run with
        // coverage (vitest.config's default) passed CI's 30-minute limit.
        // Coverage has its own CI job (ci.yml "changed-file coverage").
        [web("cycles"), webUnits, web("test:rules")]
      : []),
  ];
}
