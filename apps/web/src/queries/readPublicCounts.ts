import "server-only";

import { getBuffaloNowProjection } from "./buffaloNow";
import { publicCounts, type PublicCounts } from "./publicCounts";

import { readEventContext } from "@/events/readContext";

/**
 * Every shell render asks for these, and compiling the projection walks every
 * job and event. An instance keeps one answer per events version, day and
 * minute, the same window the default projection keeps.
 */
const WINDOW_MS = 60_000;
let recent: { key: string; counts: PublicCounts } | null = null;

/** The live counts, from the same event read /events and the home page use. */
export async function readPublicCounts(): Promise<PublicCounts> {
  const { today, version, events } = await readEventContext();
  const key = `${version}|${today}|${Math.floor(Date.now() / WINDOW_MS)}`;
  if (recent?.key === key) {
    return recent.counts;
  }
  const counts = publicCounts(
    getBuffaloNowProjection(today, undefined, [], events),
    events,
    today,
  );
  recent = { key, counts };
  return counts;
}
