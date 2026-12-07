import "server-only";

import type { Firestore } from "firebase-admin/firestore";

import { todayResponseSchema, type TodayView } from "./contracts";
import type { ActorGrant } from "./core";
import { readPeople } from "./people";
import { readFeed, readPortfolio, readSeen } from "./store";

const DAY = 86_400_000;

/**
 * Today, in one read: every project's state, what others did lately and what
 * was decided. A founder reads this instead of asking the other two.
 */
export async function readToday(
  db: Firestore,
  grant: ActorGrant,
  now: Date,
): Promise<TodayView> {
  const [portfolio, recent, decisions] = await Promise.all([
    readPortfolio(db, grant, now),
    readFeed(db, grant, { limit: 2000, perProject: 40 }),
    readFeed(db, grant, { kinds: ["decision"], limit: 12, perProject: 60 }),
  ]);
  const seen = await readSeen(
    db,
    grant,
    portfolio.map((row) => row.project.id),
  );
  const since = new Date(now.getTime() - 2 * DAY).toISOString();
  const lately = recent.filter(
    (item) =>
      item.event.recordedAt >= since &&
      // The person's own hand is left out; their agents' work is news to them too.
      !(
        item.event.actor.kind === "person" &&
        item.event.actor.id === grant.principalId
      ) &&
      !["loop", "focus"].includes(item.event.kind),
  );
  const uids = new Set<string>([grant.principalId]);
  for (const row of portfolio) {
    row.project.memberIds.forEach((uid) => uids.add(uid));
    row.state.activeAgents.forEach((agent) => uids.add(agent.holderId));
  }
  for (const item of [...lately, ...decisions]) {
    if (item.event.holderId) {
      uids.add(item.event.holderId);
    }
  }
  // Parsed on the way out, so the screen's contract and the store can't drift.
  return todayResponseSchema.parse({
    you: grant.principalId,
    portfolio,
    seen,
    lately,
    decisions,
    people: await readPeople(uids),
  });
}
