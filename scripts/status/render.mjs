// Human summary for `pnpm status`: red first, then what is waiting on the maintainer,
// then the numbers. Pure: takes the status object, returns lines.

const fmt = (value, suffix = "") => (value == null ? "?" : `${value}${suffix}`);
const MERGEABLE = { MERGEABLE: "mergeable", CONFLICTING: "CONFLICTS", UNKNOWN: "mergeability not computed yet" };
const signed = (value) => (value == null ? "?" : value > 0 ? `+${value}` : String(value));

export function renderSummary(status) {
  const out = [];
  const { sections } = status;

  out.push(`Buffalo Projects status, ${status.generatedAt.slice(0, 16).replace("T", " ")}Z`);
  out.push("");

  if (status.red.length > 0) {
    out.push(`RED (${status.red.length})`);
    for (const alert of status.red) out.push(`  x ${alert.text}`);
  } else {
    out.push("RED: none");
  }
  if (status.warn.length > 0) {
    out.push(`WARN (${status.warn.length})`);
    for (const alert of status.warn) out.push(`  ! ${alert.text}`);
  }
  if (status.unknown.length > 0) {
    out.push("UNKNOWN");
    for (const entry of status.unknown) out.push(`  ? ${entry.section}: ${entry.reason}`);
  }

  out.push("");
  out.push("WAITING ON YOU");
  const waiting = sections.waiting;
  if (Array.isArray(waiting.pullRequests)) {
    out.push(`  Open PRs (${waiting.pullRequests.length}):`);
    for (const pr of waiting.pullRequests) {
      const flags = [MERGEABLE[pr.mergeable] ?? pr.mergeable, pr.review !== "none" ? pr.review : null, pr.draft ? "draft" : null].filter(Boolean).join(", ");
      out.push(`    #${pr.number} ${pr.title.slice(0, 70)} (${pr.ageDays}d, ${flags})`);
    }
  } else if (waiting.pullRequests) {
    out.push(`  Open PRs: unknown (${waiting.pullRequests.reason})`);
  }
  if (waiting.branches && !waiting.branches.state) {
    const { unpushed, mergedNotDeleted, total } = waiting.branches;
    out.push(`  Unpushed branches (${unpushed.length}): ${unpushed.map((branch) => branch.name).join(", ") || "none"}`);
    out.push(`  Merged, not deleted: ${mergedNotDeleted.length} of ${total} local branches (git branch -d)`);
  }
  if (Array.isArray(waiting.worktrees)) {
    const safe = waiting.worktrees.filter((worktree) => worktree.safeToPrune);
    const keep = waiting.worktrees.filter((worktree) => !worktree.safeToPrune).length;
    out.push(`  Worktrees: ${waiting.worktrees.length} total, ${safe.length} safe to prune, ${keep} keep`);
    for (const worktree of safe) out.push(`    prune: ${worktree.path} [${worktree.branch}]`);
  }
  const setup = sections.setup;
  if (Array.isArray(setup.owed)) {
    for (const group of setup.owed) out.push(`  Owed setup: ${group.missing.join(", ")} -> ${group.effect}`);
  }
  if (sections.production.state === "unknown") out.push(`  Production check: ${sections.production.reason}`);

  out.push("");
  out.push("NUMBERS");
  const refresh = sections.refresh;
  if (refresh.lastRun) {
    const failing = refresh.steps.filter((step) => step.status === "failed").map((step) => `${step.name} x${step.consecutiveFailedDays}d`);
    out.push(`  Refresh ${refresh.lastRun.date}: ${refresh.overall}; ${refresh.steps.length} steps, failed: ${failing.join(", ") || "none"}`);
    const jobs = refresh.reports?.jobs;
    const events = refresh.reports?.events;
    if (jobs && !jobs.state) {
      out.push(`  Jobs ${fmt(jobs.published)} (${signed(jobs.delta)}; +${fmt(jobs.added)} -${fmt(jobs.removed)}), sources ${jobs.sources - jobs.nonHealthySources.length}/${jobs.sources} healthy`);
    }
    if (events && !events.state) {
      out.push(`  Events ${fmt(events.published)} (${signed(events.delta)}), feeds ${events.feeds - events.nonHealthyFeeds.length}/${events.feeds} healthy`);
    }
  }
  const freshness = sections.freshness;
  if (freshness.liveSnapshot || freshness.health) {
    out.push(`  Live snapshot ${fmt(freshness.liveSnapshot?.ageHours, "h")} old; health ${freshness.health?.status ?? "?"} (firestore ${freshness.health?.firestore ?? "?"})`);
  }
  if (Array.isArray(sections.crons?.jobs)) {
    const hours = (at) => (at ? `${Math.round((Date.parse(status.generatedAt) - Date.parse(at)) / 3_600_000)}h ago` : "never");
    out.push(`  Crons: ${sections.crons.jobs.map((job) => `${job.name} ${job.lastOk ? "ok" : job.level === "ok" ? "?" : "FAILED"} ${hours(job.lastAttemptAt)}`).join(", ")}`);
  }
  if (sections.production.deployment) {
    const deployment = sections.production.deployment;
    out.push(`  Production ${deployment.state} ${deployment.sha?.slice(0, 9) ?? ""} ${deployment.createdAt ?? ""}`);
  }
  const trust = sections.trust;
  if (trust.date) {
    const parts = ["jobs", "events"].filter((kind) => trust[kind]).map((kind) => `${kind} ${trust[kind].errorRatePct}% (${trust[kind].errors}/${trust[kind].sampled})`);
    out.push(`  Trust audit ${trust.date} (${trust.ageDays}d): ${parts.join(", ")}`);
  }
  const demand = sections.usage?.searchDemand;
  if (demand?.state === "ok") {
    out.push(`  Searches ${demand.window}: ${demand.searches} (${demand.zeroResult} zero-result), gaps: ${demand.gaps.join(", ") || "none"}`);
  }
  const notWired = Object.entries(sections.usage ?? {}).filter(([, value]) => value?.state === "not wired").map(([name]) => name);
  if (notWired.length > 0) out.push(`  Not wired: ${notWired.join(", ")}`);

  return out;
}

/** One line for a notification: red count plus the first red item. */
export function headline(status) {
  if (status.red.length === 0) {
    return { title: "Buffalo Projects: all clear", message: `${status.warn.length} warnings` };
  }
  return {
    title: `Buffalo Projects: ${status.red.length} red`,
    message: status.red[0].text,
  };
}
