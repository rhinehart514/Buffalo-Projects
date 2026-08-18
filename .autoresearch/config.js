// autoresearch config — copy to config.js and fill in for the project.
//
// Required:
//   metric        - human-readable name of what we're optimizing (e.g. "performance", "bundle_kb")
//   maximize      - true if higher is better, false if lower is better
//   targetFiles   - array of paths (relative to projectRoot) the mutations are allowed to edit
//   measureCmd    - shell command run from projectRoot. stdout (or stderr if no parse()) gets
//                   parsed: last numeric line is the score. Override with parse() for JSON output.
//
// Recommended:
//   minImprovement - score must improve by MORE than this to keep. Set to noise band.
//                    Lighthouse: 3 (jitter ±2). bundle bytes: 0. latency p99: 5%.
//                    Prevents jitter wins from compounding into an inflated baseline.
//   samples        - run measureCmd N times per experiment, take median. Default 1.
//                    Use 3 for Lighthouse / latency, 1 for deterministic metrics.
//   plateauLimit   - stop after N consecutive discards. Default 5.
//   targetScore    - stop when bestScore reaches this. Optional ceiling.
//   buildCmd       - shell command run from projectRoot AFTER writing mutated files,
//                    BEFORE measure. Use for compiled targets (TS, Rust, Go, bundlers).
//                    A nonzero exit = mutation crashes; runner reverts.
//   buildTimeoutMs - default 60000.
//
// Optional:
//   projectRoot   - relative to this dir. defaults to ".." (assumes .autoresearch/ inside project root)
//   subMetrics    - extra fields to display on the dashboard. parse() must return them on the result object.
//   parse(stdout) - return { score: number, [extraField]: number, ... } or null on failure.
//                   When provided, only stdout is captured. When omitted, stderr is folded in
//                   so tools like /usr/bin/time and pytest don't silently null out.
//   timeoutMs     - per-measurement timeout. default 120000.
//   dashboardPort - default 3456.

module.exports = {
  metric: 'truthful_location_points',
  maximize: true,
  projectRoot: '..',
  targetFiles: ['apps/web/src/map/publicMap.ts'],
  subMetrics: [
    'classified',
    'exact',
    'area',
    'intentionalNonSpatial',
    'unresolved',
  ],
  measureCmd: 'pnpm --dir apps/web exec tsx scripts/audit-public-map-locations.ts',
  parse(stdout) {
    const report = JSON.parse(stdout);
    return {
      score: report.score,
      classified: report.classified,
      exact: report.exact,
      area: report.area,
      intentionalNonSpatial: report.intentionalNonSpatial,
      unresolved: report.unresolved,
    };
  },
  minImprovement: 0,
  samples: 1,
  plateauLimit: 8,
  buildCmd:
    'pnpm --dir apps/web exec vitest run src/map/publicMap.test.ts --silent',
  buildTimeoutMs: 90000,
  dashboardPort: 3456,
  timeoutMs: 90000,
};
