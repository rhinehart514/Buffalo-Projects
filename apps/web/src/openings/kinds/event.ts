import type { Standing } from "../contracts";
import {
  type KindContext,
  type OpeningKindReads,
  standing,
} from "../defineKind";

import type { PublishedEvent } from "@/events/schema";
import { searchEvents } from "@/events/search";
import { markOf } from "@/lib/markOf";
import { eventPath } from "@/lib/pagePaths";
import { agentPageUrl } from "@/lib/publicPages";

const matching = ({ today, sources }: KindContext, text: string) =>
  searchEvents(sources.events, {
    text,
    from: today,
    to: null,
    host: null,
    type: null,
    offset: 0,
    limit: Infinity,
  }).matches;

const read = (
  event: PublishedEvent,
  nextDate: string,
  why: readonly string[],
): Standing =>
  standing(
    {
      key: `event:${markOf(16, event.seriesId, event.name.trim().toLowerCase())}`,
      kind: "event",
      title: event.name,
      organization: event.host,
      url: agentPageUrl(eventPath(event.id)),
      sourceUrl: event.sourceUrl,
      facts: [event.dateOrCadence, event.venue, ...why].filter(Boolean),
      closesOn: nextDate,
      checkedAt: event.checkedAt,
    },
    nextDate.slice(0, 4),
  );

/** One event several phrases find, or listed once a date, is one opening. */
function once(
  context: KindContext,
  phrases: ReadonlyArray<{ text: string; why: readonly string[] }>,
): Standing[] {
  const found = new Map<string, { at: string; standing: Standing }>();
  for (const { text, why } of phrases) {
    for (const { event, nextDate } of matching(context, text)) {
      const each = read(event, nextDate, why);
      const held = found.get(each.key);
      if (!held || held.at > nextDate) {
        found.set(each.key, { at: nextDate, standing: each });
      }
    }
  }
  return [...found.values()]
    .sort((a, b) => a.at.localeCompare(b.at))
    .map((each) => each.standing);
}

export const event: OpeningKindReads = {
  all: (context) => once(context, [{ text: "", why: [] }]),
  fitting: (context) =>
    once(
      context,
      (context.goal.words.event ?? []).map((text) => ({
        text,
        why: [`Matches “${text}”`],
      })),
    ),
};
