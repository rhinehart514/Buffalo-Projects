import "server-only";

import {
  watchListing,
  watchOf,
  watchStanding,
  type SavedWatch,
} from "./changedSinceSaved";
import type { SavedNow } from "./contracts";
import { openingSavedAs } from "./openingSaves";
import { onMap, savedPathOf } from "./savedId";
import { readSavedOpenings, type SavedOpenings } from "./savedOpenings";

import { findPublicEvent } from "@/events/publicIndex";
import { type EventReadContext, readEventContext } from "@/events/readContext";
import type { AroundItem } from "@/listings/item";
import { listingSavedAs } from "@/listings/kinds";
import { staysOut } from "@/listings/optOut";
import { resolveListing } from "@/listings/resolve";
import type { Standing } from "@/openings/contracts";
import { getPublicMapObjectInspectors } from "@/search/publicMapRead";
import type { PublicMapItem } from "@/search/types";
import { todayIso } from "@/time/buffaloDate";

/** What a saved id names, as its source has it now. */
export interface SavedSource {
  readonly now: SavedNow;
  /** Where the map item says it is; empty for a page the map doesn't hold. */
  readonly location: string;
  readonly summary: string;
  readonly watched: SavedWatch | null;
}

function fromMap(item: PublicMapItem, page: AroundItem | null): SavedSource {
  return {
    now: {
      id: item.id,
      kind: item.kind,
      title: item.title,
      // A hiring item's title is the employer and this line its open roles.
      organization: item.organization,
      path:
        page?.path ??
        item.organizationPath ??
        item.detailPath ??
        `/map?item=${encodeURIComponent(item.id)}`,
      date: page?.date ?? null,
      opensAt: page?.opensAt ?? null,
      detail: page?.detail ?? null,
      facts: [...item.facts],
    },
    location: item.locationLabel,
    summary: item.summary,
    watched: watchOf(item),
  };
}

function fromPage(
  id: string,
  page: AroundItem,
  events: EventReadContext,
): SavedSource {
  const event =
    page.kind === "event"
      ? findPublicEvent(listingSavedAs(id)?.id ?? id, events)
      : null;
  const facts = event
    ? [event.dateOrCadence, event.venue]
    : [
        page.opensAt ? `Opens ${page.opensAt}` : null,
        page.date && `Closes ${page.date}`,
        page.detail,
      ].filter((fact) => fact !== null);
  return {
    now: {
      id,
      kind: page.kind,
      title: page.title,
      organization: event
        ? `Hosted by ${page.organization}`
        : page.organization,
      path: page.path,
      date: page.date,
      opensAt: page.opensAt ?? null,
      detail: page.detail,
      facts,
    },
    location: event?.venue ?? "",
    summary: "",
    // A weekly night rolling on to its next date hasn't changed.
    watched:
      page.kind === "event"
        ? event && {
            kind: "event",
            when: event.dateOrCadence,
            venue: event.venue,
          }
        : watchListing(page.kind, page),
  };
}

/** Its page here without the agent's mark, else the page it was read from. */
function openingPath({ url, sourceUrl }: Standing): string {
  if (!url) {
    return sourceUrl ?? "";
  }
  const { pathname } = new URL(url);
  return pathname;
}

function fromOpening(
  kind: NonNullable<ReturnType<typeof openingSavedAs>>,
  opening: Standing,
  today: string,
): SavedSource {
  const { opensOn, closesOn } = opening;
  return {
    now: {
      id: opening.key,
      kind,
      title: opening.title,
      organization: opening.organization,
      path: openingPath(opening),
      date: closesOn,
      // Once that day is here, its closing date is the one that matters.
      opensAt: opensOn && opensOn > today ? opensOn : null,
      detail: null,
      facts: [...opening.facts],
    },
    location: "",
    summary: "",
    watched: watchStanding(opening),
  };
}

/**
 * Each saved id against today's public record; one not listed now is absent.
 * Hand in `opened` to also know which couldn't be checked: a second read could
 * answer where this one didn't, and call something gone that is still listed.
 */
export async function savedSources(
  ids: readonly string[],
  now: Date,
  opened: Promise<SavedOpenings> = readSavedOpenings(ids, now),
): Promise<ReadonlyMap<string, SavedSource>> {
  const paths = new Map(
    ids.flatMap((id) => {
      const path = savedPathOf(id);
      return path ? [[id, path] as const] : [];
    }),
  );
  const mapIds = ids.filter(onMap);
  const [events, pages, items, openings] = await Promise.all([
    readEventContext(),
    resolveListing([...paths.values()], now),
    mapIds.length ? getPublicMapObjectInspectors(mapIds) : null,
    opened,
  ]);
  return new Map(
    ids.flatMap((id) => {
      const page = pages.get(paths.get(id) ?? "") ?? null;
      const item = items?.get(id)?.data.item;
      const kind = openingSavedAs(id);
      const opening = openings.found.get(id);
      const source =
        kind && opening
          ? fromOpening(kind, opening, todayIso(now))
          : item
            ? fromMap(item, page)
            : page
              ? fromPage(id, page, events)
              : null;
      return source && !staysOut(source.now) ? [[id, source] as const] : [];
    }),
  );
}
