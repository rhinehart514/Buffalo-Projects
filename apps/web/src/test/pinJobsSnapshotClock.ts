// Side-effect import for tests that read the bundled jobs snapshot. Published
// jobs must have evidence newer than MAX_JOB_EVIDENCE_AGE_MS, and the snapshot
// in git is only as fresh as its last commit, so reading it against the real
// clock empties every job surface two weeks later. Import this first so
// modules that derive data at load time see the snapshot's own moment.
import { readFileSync } from "node:fs";
import path from "node:path";

import { afterAll, vi } from "vitest";
import { z } from "zod";

const snapshotPath = path.join(process.cwd(), "src/data/jobs-snapshot.json");
const { generatedAt } = z
  .object({ generatedAt: z.string() })
  .parse(JSON.parse(readFileSync(snapshotPath, "utf8")));

vi.useFakeTimers({ toFake: ["Date"] });
vi.setSystemTime(new Date(generatedAt));

afterAll(() => {
  vi.useRealTimers();
});
