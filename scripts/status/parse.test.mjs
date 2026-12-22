import { describe, expect, it } from "vitest";

import {
  classifyWorktree,
  consecutiveStepFailures,
  countStatusPorcelain,
  envKeyNames,
  liveSnapshotAlert,
  newestLogPerDay,
  parseAuditHeadline,
  parseRefreshLog,
  parseWorktreePorcelain,
  unarchivedVersions,
} from "./parse.mjs";

// Shaped on the 2026-10-16 log: the digest failed, the run still said done.
const DIGEST_FAILED_BUT_DONE = `
== Checkout main (07:17:05)

== Install and build packages (07:17:06)
Scope: 14 of 15 workspace projects

== Refresh jobs (07:17:12)
stderr | app/api/admin/job-reports/route.test.ts > returns a private error when storage fails
Failed to read job reports Error: unavailable

== Refresh events (07:26:45)

== Record changes and validate (07:27:05)

== Triage sources (07:29:35)

== Commit validated snapshots (07:29:36)

== Wait for production to serve the new snapshot (07:29:39)
Expected 2026-10-16T11:17:14.277Z; public API serves 2026-10-16T11:17:14.277Z

== Send saved-search digests (07:36:51)
No mail credentials in /Users/x/.config/buffalo-projects/refresh.env; rendering the digest without sending.
Error: 9 FAILED_PRECONDITION: The query requires a COLLECTION_GROUP_ASC index
/Users/x/.buffalo-projects/refresh/apps/web:
 ERR_PNPM_RECURSIVE_RUN_FIRST_FAIL  @buffalo/web@0.1.0 alerts:digest: \`tsx scripts/alerts-digest.ts --dry-run\`
Exit status 1

== Summarize search demand (07:36:54)
37 searches, 22 shapes, 1 gaps

== Done: jobs success, events success, changed 1, live success (07:36:57)
`;

// Shaped on the 2026-10-15 log: set -e stopped the run during validation.
const ABORTED = `
== Checkout main (07:17:03)
== Install and build packages (07:17:04)
== Refresh jobs (07:17:09)
== Refresh events (07:27:15)
== Record changes and validate (07:27:30)
 FAIL  src/events/registry.test.ts > event source registry
 ERR_PNPM_RECURSIVE_EXEC_FIRST_FAIL  Command failed with exit code 1: vitest run job events changes
`;

const CLEAN = `
== Checkout main (07:17:03)
== Send saved-search digests (07:34:18)
dry run: 1 evaluated, 0 emails rendered
== Done: jobs success, events success, changed 1, live success (07:34:22)
`;

describe("parseRefreshLog", () => {
  it("flags a step that failed even though the run said done", () => {
    const parsed = parseRefreshLog(DIGEST_FAILED_BUT_DONE);
    expect(parsed.overall).toBe("done");
    expect(parsed.summary).toMatchObject({ jobs: "success", events: "success", changed: 1, live: "success" });
    expect(parsed.steps.map((step) => step.name)).toEqual([
      "Checkout main",
      "Install and build packages",
      "Refresh jobs",
      "Refresh events",
      "Record changes and validate",
      "Triage sources",
      "Commit validated snapshots",
      "Wait for production to serve the new snapshot",
      "Send saved-search digests",
      "Summarize search demand",
    ]);
    expect(parsed.failedSteps).toEqual(["Send saved-search digests"]);
    expect(parsed.hiddenFailures).toEqual(["Send saved-search digests"]);
    const digest = parsed.steps.find((step) => step.name === "Send saved-search digests");
    expect(digest.reason).toMatch(/^ERR_PNPM_RECURSIVE_RUN_FIRST_FAIL/);
    expect(digest.notes).toEqual(["dry run: no mail credentials"]);
  });

  it("does not treat test stderr mentioning Error as a failure", () => {
    const parsed = parseRefreshLog(DIGEST_FAILED_BUT_DONE);
    expect(parsed.steps.find((step) => step.name === "Refresh jobs").status).toBe("ok");
  });

  it("marks the step a run stopped in as failed", () => {
    const parsed = parseRefreshLog(ABORTED);
    expect(parsed.overall).toBe("aborted");
    expect(parsed.summary).toBeNull();
    expect(parsed.failedSteps).toEqual(["Record changes and validate"]);
    expect(parsed.hiddenFailures).toEqual([]);
  });

  it("marks the last step failed when a run stops without an error line", () => {
    const parsed = parseRefreshLog("== Checkout main (07:00:00)\n== Refresh jobs (07:00:01)\n");
    expect(parsed.overall).toBe("aborted");
    expect(parsed.steps[1]).toMatchObject({ status: "failed", reason: "the run stopped during this step" });
  });

  it("reports needs-attention when a pipeline failed", () => {
    const parsed = parseRefreshLog("== Refresh jobs (07:00:00)\n== Done: jobs failure, events success, changed 0, live skipped (07:10:00)\n");
    expect(parsed.overall).toBe("needs-attention");
    expect(parsed.hiddenFailures).toEqual([]);
  });

  it("fails the wait step when the public API serves an older snapshot", () => {
    const parsed = parseRefreshLog(
      "== Wait for production to serve the new snapshot (07:00:00)\nExpected 2026-10-19T11:17:10.495Z; public API serves 2026-10-18T11:17:16.925Z\n== Done: jobs success, events success, changed 1, live failure (07:20:00)\n",
    );
    expect(parsed.failedSteps).toEqual(["Wait for production to serve the new snapshot"]);
    expect(parsed.overall).toBe("needs-attention");
  });

  it("recognizes a skipped run and an empty log", () => {
    expect(parseRefreshLog("Another refresh is running (/x.lock). Exiting.\n").overall).toBe("skipped");
    expect(parseRefreshLog("").overall).toBe("empty");
  });

  it("reads today's done line, with tests and unread sources, as done", () => {
    const parsed = parseRefreshLog(
      "== Refresh jobs (07:17:00)\n== Done: jobs success, events success, tests failure, changed 1, live success, unread job sources 30 (30 behind a bot challenge) (07:50:03)\n",
    );
    expect(parsed.overall).toBe("done");
    expect(parsed.summary).toMatchObject({ jobs: "success", events: "success", tests: "failure", changed: 1, live: "success" });
    expect(parsed.steps.map((step) => step.name)).toEqual(["Refresh jobs"]);
  });

  it("reads failures the refresh went on from on purpose as degraded, not hidden", () => {
    const parsed = parseRefreshLog(
      [
        "== Check page freshness (07:20:00)",
        " ELIFECYCLE  Command failed with exit code 1.",
        "The freshness check found stale or missing pages (above); the refresh goes on.",
        "== Record changes and validate (07:30:00)",
        " ERR_PNPM_RECURSIVE_EXEC_FIRST_FAIL  Command failed with exit code 1: vitest run job events changes",
        "Unit tests failed on today's data (above); publishing goes on and the alert email carries the output.",
        "== Done: jobs success, events success, tests failure, changed 1, live success (07:50:00)",
      ].join("\n"),
    );
    expect(parsed.overall).toBe("done");
    expect(parsed.failedSteps).toEqual([]);
    expect(parsed.hiddenFailures).toEqual([]);
    expect(parsed.steps.map((step) => step.status)).toEqual(["degraded", "degraded"]);
  });

  it("names the cause when the snapshot pull gave up", () => {
    const parsed = parseRefreshLog(
      [
        "== Pull the published snapshots (07:17:20)",
        "The billing account for the owning project is disabled in state delinquent",
        "Pull attempt 1 of 4 failed (Google Cloud billing for the project is disabled); retrying in 60s.",
        "could not pull the published snapshots after 4 attempts: Google Cloud billing for the project is disabled",
      ].join("\n"),
    );
    expect(parsed.overall).toBe("aborted");
    expect(parsed.steps[0].reason).toMatch(/^could not pull the published snapshots after 4 attempts: Google Cloud billing/);
  });

  it("reads a lease stand-down as stood down, not aborted", () => {
    const parsed = parseRefreshLog(
      "== Take the refresh lease (mac-1) (07:17:18)\nStanding down (recent-success): a refresh succeeded at 07:50.\n",
    );
    expect(parsed.overall).toBe("stood-down");
  });

  it("reads a clean run as done with nothing failed", () => {
    const parsed = parseRefreshLog(CLEAN);
    expect(parsed.overall).toBe("done");
    expect(parsed.failedSteps).toEqual([]);
  });
});

describe("consecutiveStepFailures", () => {
  const failing = { failedSteps: ["Send saved-search digests"] };
  const passing = { failedSteps: [] };

  it("counts back over consecutive days", () => {
    const runs = [
      { date: "2026-10-18", parsed: failing },
      { date: "2026-10-17", parsed: failing },
      { date: "2026-10-16", parsed: failing },
      { date: "2026-10-15", parsed: passing },
    ];
    expect(consecutiveStepFailures(runs)).toEqual({ "Send saved-search digests": 3 });
  });

  it("stops at a missing day", () => {
    const runs = [
      { date: "2026-10-18", parsed: failing },
      { date: "2026-10-16", parsed: failing },
    ];
    expect(consecutiveStepFailures(runs)).toEqual({ "Send saved-search digests": 1 });
  });

  it("is empty when the newest run is clean", () => {
    expect(consecutiveStepFailures([{ date: "2026-10-19", parsed: passing }])).toEqual({});
  });
});

describe("newestLogPerDay", () => {
  it("keeps the latest log of each day, newest day first", () => {
    const days = newestLogPerDay([
      "refresh-2026-10-14-1603.log",
      "refresh-2026-10-14-1613.log",
      "refresh-2026-10-15-0717.log",
      "launchd.log",
      "data-triage.md",
    ]);
    expect(days.map((day) => day.name)).toEqual(["refresh-2026-10-15-0717.log", "refresh-2026-10-14-1613.log"]);
  });
});

describe("worktrees", () => {
  const PORCELAIN = `worktree /repo
HEAD aaa
branch refs/heads/main

worktree /repo/.claude/worktrees/agent-1
HEAD bbb
branch refs/heads/jobs/trust-signals

worktree /tmp/gone
HEAD ccc
detached
prunable gitdir file points to non-existent location

worktree /locked
HEAD ddd
branch refs/heads/keep-me
locked reason
`;

  it("parses git worktree list --porcelain", () => {
    expect(parseWorktreePorcelain(PORCELAIN)).toEqual([
      { path: "/repo", head: "aaa", branch: "main", detached: false, bare: false, locked: false, prunable: false },
      { path: "/repo/.claude/worktrees/agent-1", head: "bbb", branch: "jobs/trust-signals", detached: false, bare: false, locked: false, prunable: false },
      { path: "/tmp/gone", head: "ccc", branch: null, detached: true, bare: false, locked: false, prunable: true },
      { path: "/locked", head: "ddd", branch: "keep-me", detached: false, bare: false, locked: true, prunable: false },
    ]);
  });

  const base = { isMain: false, exists: true, prunable: false, locked: false, dirty: 0, untracked: 0, merged: true, detached: false };

  it("calls a clean, merged worktree safe to prune", () => {
    expect(classifyWorktree(base)).toEqual({ safeToPrune: true, reasons: ["clean and merged"] });
    expect(classifyWorktree({ ...base, detached: true }).reasons).toEqual(["clean, detached at a commit on main"]);
  });

  it("never prunes the main checkout or a locked worktree", () => {
    expect(classifyWorktree({ ...base, isMain: true }).safeToPrune).toBe(false);
    expect(classifyWorktree({ ...base, locked: true }).safeToPrune).toBe(false);
  });

  it("keeps worktrees with local changes, untracked files or unmerged commits", () => {
    expect(classifyWorktree({ ...base, dirty: 2 })).toEqual({ safeToPrune: false, reasons: ["2 uncommitted changes"] });
    expect(classifyWorktree({ ...base, untracked: 1 }).reasons).toEqual(["1 untracked files"]);
    expect(classifyWorktree({ ...base, merged: false }).reasons).toEqual(["commits not on main"]);
  });

  it("keeps a worktree used in the last day even when it looks merged", () => {
    expect(classifyWorktree({ ...base, activeHoursAgo: 0.2 })).toEqual({ safeToPrune: false, reasons: ["used 0h ago"] });
    expect(classifyWorktree({ ...base, activeHoursAgo: 72 }).safeToPrune).toBe(true);
  });

  it("treats anything unknown as unsafe", () => {
    expect(classifyWorktree({ ...base, dirty: null, untracked: null, merged: null })).toEqual({
      safeToPrune: false,
      reasons: ["status unreadable", "merge state unknown"],
    });
  });

  it("lets git worktree prune handle a directory that is gone", () => {
    expect(classifyWorktree({ ...base, exists: false, merged: false }).safeToPrune).toBe(true);
  });

  it("counts tracked and untracked changes", () => {
    expect(countStatusPorcelain(" M a.ts\nA  b.ts\n?? founder/\n?? x\n")).toEqual({ dirty: 2, untracked: 2 });
    expect(countStatusPorcelain("")).toEqual({ dirty: 0, untracked: 0 });
  });
});

describe("envKeyNames", () => {
  it("returns names of keys with values and never the values", () => {
    const names = envKeyNames('TYPESAFE_API_KEY=abc\nexport SMTP_USER="me"\nEMPTY=\nQUOTED_EMPTY=""\n# SMTP_PASS=x\n');
    expect([...names].sort()).toEqual(["SMTP_USER", "TYPESAFE_API_KEY"]);
  });
});

describe("parseAuditHeadline", () => {
  it("reads the jobs and events headline rates", () => {
    const markdown = `# Trust audit\n\n## Headline\n\n**Jobs: 18% of sampled listings have at least one material error (11 of 60). On 10/16 it was 36% (16 of 45).** More.\n\n**Events: 24% of dated events in the next 30 days have an error (13 of 54); 11% have a material one (6 of 54).** No baseline.\n`;
    expect(parseAuditHeadline(markdown)).toEqual({
      jobs: {
        errorRatePct: 18,
        errors: 11,
        sampled: 60,
        headline: "Jobs: 18% of sampled listings have at least one material error (11 of 60).".replace("Jobs: ", ""),
      },
      events: {
        errorRatePct: 24,
        errors: 13,
        sampled: 54,
        headline: "24% of dated events in the next 30 days have an error (13 of 54); 11% have a material one (6 of 54).",
      },
    });
  });

  it("returns nothing for an audit without a headline", () => {
    expect(parseAuditHeadline("# Notes\nnothing here")).toEqual({});
  });
});

describe("unarchivedVersions", () => {
  const now = new Date("2026-12-22T16:00:00Z");
  const old = "20261220T121719116Z-mac-20261220T121705Z";
  const fresh = "20261222T121714989Z-mac-20261222T121701Z";
  const list = (...versions) => versions.map((version) => `gs://bucket/versions/${version}/`).join("\n");

  it("names a version the archive missed", () => {
    expect(unarchivedVersions(list(old, fresh), "", now, 36)).toEqual([old]);
  });

  it("is quiet when the archive holds it, or the copy hasn't run yet", () => {
    expect(unarchivedVersions(list(old, fresh), list(old), now, 36)).toEqual([]);
  });
});

describe("liveSnapshotAlert", () => {
  const limits = { warnAfterHours: 26, staleAfterHours: 36 };

  it("is quiet within a day of the last publish", () => {
    expect(liveSnapshotAlert(23.5, limits)).toBeNull();
  });

  it("warns once a daily publish was missed", () => {
    expect(liveSnapshotAlert(29.4, limits)).toMatchObject({ level: "warn" });
  });

  it("is red past the data-freshness alarm", () => {
    expect(liveSnapshotAlert(40, limits)).toMatchObject({ level: "red", text: expect.stringMatching(/40h-old/) });
  });

  it("warns when production serves no snapshot time", () => {
    expect(liveSnapshotAlert(null, limits)).toMatchObject({ level: "warn" });
  });
});
