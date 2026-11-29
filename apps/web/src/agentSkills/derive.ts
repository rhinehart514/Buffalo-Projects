// What a team's agent skills have done, read off results and hand-offs that
// already exist. Nothing here is stored. Pure.

import {
  checkLabel,
  checkTrend,
  type Handoff,
  type StoredAgentSkills,
  type StoredCheck,
} from "@buffalo/schema";

import type { TeamAgentSkill } from "./contracts";

export interface SkillHolder {
  readonly uid: string;
  readonly name: string;
  readonly login: string | null;
  readonly sources: readonly StoredAgentSkills[];
}

/** A skill's name as a result key: "SEO audit" matches the column "seo-audit". */
export function keyOfName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

interface Accum {
  name: string;
  description: string;
  posts: string[];
  syncedAt: string;
  people: Map<string, TeamAgentSkill["people"][number]>;
}

/** The team's skills, one row per name, with who has each and how it has run. */
export function deriveTeamAgentSkills(
  holders: readonly SkillHolder[],
  results: {
    readonly checks: readonly StoredCheck[];
    readonly handoffs: readonly Handoff[];
  },
): TeamAgentSkill[] {
  const byName = new Map<string, Accum>();
  for (const holder of holders) {
    for (const source of holder.sources) {
      for (const skill of source.skills) {
        const id = skill.name.toLowerCase();
        const row: Accum = byName.get(id) ?? {
          name: skill.name,
          description: skill.description,
          posts: [],
          syncedAt: source.syncedAt,
          people: new Map(),
        };
        // The newest sync's words stand for the skill.
        if (source.syncedAt > row.syncedAt) {
          row.description = skill.description;
          row.syncedAt = source.syncedAt;
        }
        for (const key of skill.posts) {
          if (!row.posts.includes(key)) {
            row.posts.push(key);
          }
        }
        row.people.set(holder.uid, {
          uid: holder.uid,
          name: holder.name,
          login: holder.login,
        });
        byName.set(id, row);
      }
    }
  }
  return [...byName.values()]
    .map((row) => skillRow(row, results))
    .sort(
      (a, b) =>
        Number(b.column !== null) - Number(a.column !== null) ||
        (b.lastRun?.at ?? "").localeCompare(a.lastRun?.at ?? "") ||
        a.name.localeCompare(b.name),
    );
}

/** The first item with the latest instant, in one pass. */
function latestBy<T>(
  items: readonly T[],
  at: (item: T) => string,
): T | undefined {
  let latest: T | undefined;
  for (const item of items) {
    if (latest === undefined || at(item).localeCompare(at(latest)) > 0) {
      latest = item;
    }
  }
  return latest;
}

function skillRow(
  row: Accum,
  results: {
    readonly checks: readonly StoredCheck[];
    readonly handoffs: readonly Handoff[];
  },
): TeamAgentSkill {
  const keys = new Set(
    row.posts.length > 0 ? row.posts : [keyOfName(row.name)],
  );
  const mine = results.checks.filter((check) => keys.has(check.analysis));
  const finished = results.handoffs.filter(
    (handoff) =>
      keys.has(handoff.analysis ?? "") &&
      (handoff.status === "done" || handoff.status === "failed"),
  );
  const latestCheck = latestBy(mine, (check) => check.runAt);
  const latestHandoff = latestBy(
    finished,
    (handoff) => handoff.result?.finishedAt ?? handoff.createdAt,
  );
  const handoffAt = latestHandoff
    ? (latestHandoff.result?.finishedAt ?? latestHandoff.createdAt)
    : "";
  const lastRun: TeamAgentSkill["lastRun"] =
    latestCheck && latestCheck.runAt >= handoffAt
      ? {
          at: latestCheck.runAt,
          outcome: "posted",
          verdict: latestCheck.verdict,
          tone: latestCheck.tone,
        }
      : latestHandoff
        ? {
            at: handoffAt,
            outcome: latestHandoff.status === "failed" ? "failed" : "done",
            verdict: null,
            tone: null,
          }
        : null;
  // A column only when something says so: the skill's own keys, or a result
  // that already carries its name.
  const columnCheck = row.posts[0]
    ? mine.find((check) => check.analysis === row.posts[0])
    : latestCheck;
  const columnKey = row.posts[0] ?? latestCheck?.analysis;
  const trendSource = latestBy(
    mine.filter((check) => check.measure),
    (check) => check.runAt,
  );
  return {
    name: row.name,
    description: row.description,
    people: [...row.people.values()],
    column: columnKey
      ? {
          key: columnKey,
          label: columnCheck ? checkLabel(columnCheck) : columnKey,
        }
      : null,
    lastRun,
    handoffs: {
      done: finished.filter((handoff) => handoff.status === "done").length,
      failed: finished.filter((handoff) => handoff.status === "failed").length,
    },
    trend: trendSource ? checkTrend(trendSource).map((run) => run.value) : [],
  };
}
