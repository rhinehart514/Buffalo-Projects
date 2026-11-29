const pnpm = (name, ...args) => ({ name, run: ["pnpm", args] });

export function checkPlan(
  profile,
  { workers, relatedTo = null, changed = null } = {},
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
    const touches = (prefix) =>
      !changed || changed.some((file) => file.startsWith(prefix));
    return [
      typecheck,
      workspaceLint,
      antiSlop,
      ...(touches("apps/web/") || touches("packages/") ? [webUnits] : []),
      ...(touches("packages/") || touches("apps/cli/") || touches("apps/mcp/")
        ? [
            {
              ...packageUnits,
              run: ["pnpm", [...packageUnits.run[1], ...related]],
            },
          ]
        : []),
    ];
  }
  if (profile !== "check" && profile !== "deep")
    throw new Error(`Unknown check profile: ${profile}`);
  const web = (command) =>
    pnpm(`web ${command}`, "--filter", "@buffalo/web", command);
  return [
    scripts,
    antiSlop,
    workspaceLint,
    ...(profile === "deep" ? [pnpm("adapter tools", "test:tools")] : []),
    pnpm("runtime packages", "verify:runtime-packages"),
    ...(profile === "deep"
      ? [pnpm("adapter packages", "verify:adapter-packages")]
      : []),
    typecheck,
    web("lint"),
    web("style:lint"),
    web("verify:launch-surface"),
    web("verify:design-system"),
    web("lint:design-system"),
    ...(profile === "deep"
      ? [
          web("knip"),
          web("cycles"),
          web("depcheck"),
          web("test"),
          web("test:rules"),
        ]
      : []),
  ];
}
