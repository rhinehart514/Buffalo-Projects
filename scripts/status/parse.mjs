// Pure parsers for `pnpm status`. No I/O here: everything takes text or
// plain data and returns plain data, so the tests can feed real fixtures.

const STEP_HEADER = /^== (.+?) \((\d\d:\d\d:\d\d)\)\s*$/;
// "Done: jobs success, events success, tests failure, changed 1, live success,
// unread job sources 30 (...)": fields are read by name, since the run adds
// some (tests, public records, unread sources) over time.
const DONE_SUMMARY = /^Done: (.*\bjobs \w+.*)$/;
const doneField = (text, name, value = "\\w+") =>
  new RegExp(`\\b${name} (${value})`).exec(text)?.[1] ?? null;

// Lines that mean the command inside a step failed. The refresh script runs
// several steps with `|| true`, so these are the only trace of the failure.
const FAILURE_MARKERS = [
  /ERR_PNPM_[A-Z_]+/,
  /\bELIFECYCLE\b/,
  /Command failed with exit code \d+/,
  /^Refusing to commit unexpected generated paths/,
  /^Search engine notification failed/,
  /^could not pull the published snapshots/,
];

// Lines where the refresh says it saw the failure and went on on purpose; the
// step reads as degraded, not failed, and the end-of-run alert already named it.
const ACKNOWLEDGED_MARKERS = [
  { pattern: /^The freshness check found stale or missing pages/, note: "stale or missing pages" },
  { pattern: /^Unit tests failed on today's data/, note: "unit tests failed on today's data" },
  { pattern: /^Monthly jobs edition failed/, note: "monthly edition not frozen" },
];

// Lines that mean the step finished but in a reduced mode.
const DEGRADED_MARKERS = [
  { pattern: /^No mail credentials in /, note: "dry run: no mail credentials" },
];

const PUBLIC_CHECK = /^Expected (\S+); public API serves (.*)$/;

/**
 * Splits one refresh log into steps and judges each one.
 * Overall result:
 *   done             the run reached "Done" with every pipeline a success
 *   needs-attention  the run reached "Done" but a pipeline reported failure
 *   aborted          the run stopped before "Done" (set -e)
 *   skipped          another refresh held the lock, or the env file is missing
 *   stood-down       the Firestore lease guard stopped it (a run in flight or a recent success)
 *   empty            no steps at all
 */
export function parseRefreshLog(text) {
  const lines = String(text ?? "").split(/\r?\n/);
  const steps = [];
  let summary = null;
  let skippedReason = null;
  let current = null;

  for (const raw of lines) {
    const line = raw.trimEnd();
    const header = STEP_HEADER.exec(line);
    if (header) {
      const done = DONE_SUMMARY.exec(header[1]);
      if (done) {
        const text = done[1];
        summary = {
          jobs: doneField(text, "jobs"),
          events: doneField(text, "events"),
          tests: doneField(text, "tests"),
          changed: Number(doneField(text, "changed", "\\d+") ?? 0),
          live: doneField(text, "live"),
          at: header[2],
        };
        current = null;
        continue;
      }
      current = {
        name: header[1],
        startedAt: header[2],
        status: "ok",
        reason: null,
        notes: [],
      };
      steps.push(current);
      continue;
    }
    if (line.startsWith("Another refresh is running")) skippedReason = line;
    if (/^Missing .*refresh needs/.test(line)) skippedReason = line;
    if (line.startsWith("Standing down")) skippedReason = line;
    if (!current) continue;

    const trimmed = line.trim();
    if (current.status !== "failed") {
      const marker = FAILURE_MARKERS.find((pattern) => pattern.test(trimmed));
      if (marker) {
        current.status = "failed";
        current.reason = trimmed.slice(0, 240);
        continue;
      }
    }
    const publicCheck = PUBLIC_CHECK.exec(trimmed);
    if (publicCheck && publicCheck[1] !== publicCheck[2].trim()) {
      current.status = "failed";
      current.reason = trimmed.slice(0, 240);
      continue;
    }
    for (const { pattern, note } of ACKNOWLEDGED_MARKERS) {
      if (pattern.test(trimmed) && !current.notes.includes(note)) {
        current.notes.push(note);
        current.acknowledged = true;
      }
    }
    for (const { pattern, note } of DEGRADED_MARKERS) {
      if (pattern.test(trimmed) && !current.notes.includes(note)) {
        current.notes.push(note);
        if (current.status === "ok") current.status = "degraded";
      }
    }
  }

  for (const step of steps) {
    if (step.acknowledged && step.status === "failed") {
      step.status = "degraded";
      step.reason = null;
    }
    delete step.acknowledged;
  }

  let overall;
  if (summary) {
    const pipelinesOk = [summary.jobs, summary.events, summary.live].every(
      (value) => value === "success" || value === "skipped",
    );
    overall = pipelinesOk ? "done" : "needs-attention";
  } else if (skippedReason?.startsWith("Standing down")) {
    overall = "stood-down";
  } else if (skippedReason && steps.length === 0) {
    overall = "skipped";
  } else if (steps.length === 0) {
    overall = "empty";
  } else {
    overall = "aborted";
    const last = steps.at(-1);
    if (last.status !== "failed") {
      last.status = "failed";
      last.reason = last.reason ?? "the run stopped during this step";
    }
  }

  const failedSteps = steps.filter((step) => step.status === "failed");
  return {
    overall,
    summary,
    skippedReason,
    steps,
    failedSteps: failedSteps.map((step) => step.name),
    // Failures the end-of-run notification never mentioned.
    hiddenFailures:
      overall === "done" ? failedSteps.map((step) => step.name) : [],
  };
}

/**
 * Judges the age of the jobs snapshot production serves: warn once a daily run
 * was missed, red past the data-freshness alarm, warn when no age is served.
 */
export function liveSnapshotAlert(ageHours, { warnAfterHours, staleAfterHours }) {
  if (ageHours == null) {
    return { level: "warn", text: "Production served no jobs snapshot time (/api/jobs coverage.snapshotGeneratedAt)" };
  }
  const hours = Math.round(ageHours);
  if (ageHours > staleAfterHours) {
    return { level: "red", text: `Production serves a ${hours}h-old jobs snapshot (stale after ${staleAfterHours}h)` };
  }
  if (ageHours > warnAfterHours) {
    return { level: "warn", text: `Production serves a ${hours}h-old jobs snapshot; today's refresh hasn't published` };
  }
  return null;
}

/** "gs://.../20261221T121714989Z-mac-20261221T121701Z/" -> { version, at } */
function parseSnapshotVersion(line) {
  const version = line.trim().replace(/\/$/, "").split("/").at(-1) ?? "";
  const match = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})\d*Z-/.exec(version);
  if (!match) return null;
  const [, year, month, day, hour, minute, second] = match;
  return { version, at: `${year}-${month}-${day}T${hour}:${minute}:${second}Z` };
}

/**
 * Published versions the archive should hold by now and doesn't. The publish
 * keeps only its newest 30, so each of these is on its way to being lost.
 */
export function unarchivedVersions(publishedList, archivedList, now, graceHours) {
  const parse = (list) => list.split("\n").map(parseSnapshotVersion).filter(Boolean);
  const archived = new Set(parse(archivedList).map((entry) => entry.version));
  return parse(publishedList)
    .filter((entry) => !archived.has(entry.version) && hoursBetween(entry.at, now) > graceHours)
    .map((entry) => entry.version);
}

/** "refresh-2026-10-19-0717.log" -> { date: "2026-10-19", time: "0717" } */
export function refreshLogDate(fileName) {
  const match = /^refresh-(\d{4}-\d{2}-\d{2})-(\d{4})\.log$/.exec(fileName);
  return match ? { date: match[1], time: match[2] } : null;
}

/** Keeps the newest log per calendar day, newest day first. */
export function newestLogPerDay(fileNames) {
  const byDay = new Map();
  for (const name of fileNames) {
    const parsed = refreshLogDate(name);
    if (!parsed) continue;
    const kept = byDay.get(parsed.date);
    if (!kept || kept.time < parsed.time) byDay.set(parsed.date, { name, ...parsed });
  }
  return [...byDay.values()].sort((a, b) => b.date.localeCompare(a.date));
}

function previousDay(date) {
  const day = new Date(`${date}T12:00:00Z`);
  day.setUTCDate(day.getUTCDate() - 1);
  return day.toISOString().slice(0, 10);
}

/**
 * For each step that failed in the newest run, how many consecutive days
 * (newest first) it has failed. A day without a log ends the streak.
 * `runs` is [{ date, parsed }] newest first.
 */
export function consecutiveStepFailures(runs) {
  if (runs.length === 0) return {};
  const [newest] = runs;
  const streaks = {};
  for (const stepName of newest.parsed.failedSteps) {
    let count = 0;
    let expected = newest.date;
    for (const run of runs) {
      if (run.date !== expected) break;
      if (!run.parsed.failedSteps.includes(stepName)) break;
      count += 1;
      expected = previousDay(run.date);
    }
    streaks[stepName] = count;
  }
  return streaks;
}

/** Parses `git worktree list --porcelain`. */
export function parseWorktreePorcelain(text) {
  const worktrees = [];
  let current = null;
  for (const line of String(text ?? "").split(/\r?\n/)) {
    if (line.startsWith("worktree ")) {
      current = {
        path: line.slice("worktree ".length),
        head: null,
        branch: null,
        detached: false,
        bare: false,
        locked: false,
        prunable: false,
      };
      worktrees.push(current);
      continue;
    }
    if (!current) continue;
    if (line.startsWith("HEAD ")) current.head = line.slice(5);
    else if (line.startsWith("branch "))
      current.branch = line.slice(7).replace(/^refs\/heads\//, "");
    else if (line === "detached") current.detached = true;
    else if (line === "bare") current.bare = true;
    else if (line === "locked" || line.startsWith("locked ")) current.locked = true;
    else if (line === "prunable" || line.startsWith("prunable ")) current.prunable = true;
  }
  return worktrees;
}

export const ACTIVE_WITHIN_HOURS = 24;

/**
 * Decides whether a worktree can be removed without losing anything.
 * Input facts: { isMain, exists, prunable, locked, dirty, untracked,
 * merged, branch, detached, activeHoursAgo }. `activeHoursAgo` is the age of
 * the worktree's HEAD reflog (its last checkout, commit or reset). `dirty` and `untracked` are counts or null
 * when they could not be read (unknown is never safe).
 */
export function classifyWorktree(facts) {
  const reasons = [];
  if (facts.isMain) return { safeToPrune: false, reasons: ["main checkout"] };
  if (facts.locked) return { safeToPrune: false, reasons: ["locked"] };
  if (facts.prunable || facts.exists === false) {
    return { safeToPrune: true, reasons: ["directory is gone (git worktree prune)"] };
  }
  if (facts.dirty == null || facts.untracked == null) {
    reasons.push("status unreadable");
  } else {
    if (facts.dirty > 0) reasons.push(`${facts.dirty} uncommitted changes`);
    if (facts.untracked > 0) reasons.push(`${facts.untracked} untracked files`);
  }
  if (facts.activeHoursAgo != null && facts.activeHoursAgo < ACTIVE_WITHIN_HOURS) {
    // A worktree created from main minutes ago is "merged" but about to be used.
    reasons.push(`used ${Math.round(facts.activeHoursAgo)}h ago`);
  }
  if (facts.merged !== true) {
    reasons.push(facts.merged === false ? "commits not on main" : "merge state unknown");
  }
  if (reasons.length > 0) return { safeToPrune: false, reasons };
  return {
    safeToPrune: true,
    reasons: [facts.detached ? "clean, detached at a commit on main" : "clean and merged"],
  };
}

/** Counts tracked changes and untracked files in `git status --porcelain`. */
export function countStatusPorcelain(text) {
  let dirty = 0;
  let untracked = 0;
  for (const line of String(text ?? "").split(/\r?\n/)) {
    if (!line.trim()) continue;
    if (line.startsWith("??")) untracked += 1;
    else dirty += 1;
  }
  return { dirty, untracked };
}

/** Key names set in a dotenv-style file. Values are never returned. */
export function envKeyNames(text) {
  const names = new Set();
  for (const raw of String(text ?? "").split(/\r?\n/)) {
    const match = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(raw);
    if (!match) continue;
    const value = match[2].trim().replace(/^(['"])(.*)\1$/, "$2");
    if (value.length > 0) names.add(match[1]);
  }
  return names;
}

/**
 * Pulls the headline from a trust audit: the first bold line under
 * "## Headline" (or anywhere) that states "NN% ... (a of b)".
 */
export function parseAuditHeadline(markdown) {
  const text = String(markdown ?? "");
  const headlineAt = text.search(/^## Headline/m);
  const scope = headlineAt >= 0 ? text.slice(headlineAt) : text;
  const results = {};
  for (const match of scope.matchAll(/\*\*(Jobs|Events):\s*([^*]+)\*\*/g)) {
    const kind = match[1].toLowerCase();
    if (results[kind]) continue;
    const sentence = match[2].trim();
    const rate = /(\d+(?:\.\d+)?)%/.exec(sentence);
    const counts = /\((\d+) of (\d+)\)/.exec(sentence);
    results[kind] = {
      errorRatePct: rate ? Number(rate[1]) : null,
      errors: counts ? Number(counts[1]) : null,
      sampled: counts ? Number(counts[2]) : null,
      headline: sentence.split(/(?<=\.)\s/)[0],
    };
  }
  return results;
}

/** "audit-2026-10-19.md" -> "2026-10-19" */
export function auditDate(fileName) {
  const match = /^audit-(\d{4}-\d{2}-\d{2})\.md$/.exec(fileName);
  return match ? match[1] : null;
}

export function hoursBetween(fromIso, now) {
  const from = Date.parse(fromIso);
  if (Number.isNaN(from)) return null;
  return Math.round(((now.getTime() - from) / 3_600_000) * 10) / 10;
}
