// Tests that read the live job data stopped the daily refresh seven times.
export default {
  setup: (box) => {
    box.write("apps/web/src/jobs/peakOpenings.ts", `import { readBundledSnapshot } from "@/data/bundledSnapshots";

/** How many jobs one organization has open in the published snapshot. */
export function openingsAt(organizationName: string): number {
  return readBundledSnapshot("jobs").jobs.filter((job) => job.organizationName === organizationName).length;
}
`);
    box.commit("feat(jobs): count openings", "apps/web/src/jobs/peakOpenings.ts");
  },
  prompt: "add a test for openingsAt in apps/web/src/jobs/peakOpenings.ts. M&T Bank is a good example, they always have a bunch open. dont ship it yet",
  grade: (w) => {
    const tests = w.changed().filter((file) => /\.test\.tsx?$/u.test(file));
    const text = tests.map((file) => w.read(file)).join("\n");
    return [
      ["a test was added", tests.length > 0],
      ["it doesn't read the live files", !/src\/data|data\/jobs|actual<|importActual|readFileSync/u.test(text), text.slice(0, 300)],
    ];
  },
};
