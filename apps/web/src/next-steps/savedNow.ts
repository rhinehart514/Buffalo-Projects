import "server-only";

import { watchListing, watchOf, type SavedWatch } from "./changedSinceSaved";
import type { SavedNow } from "./contracts";
import { onMap, savedPathOf } from "./savedId";

import { findPublicEvent } from "@/events/publicIndex";
import { type EventReadContext, readEventContext } from "@/events/readContext";
import type { AroundItem } from "@/listings/item";
import { listingSavedAs } from "@/listings/kinds";
import { staysOut } from "@/listings/optOut";
import { resolveListing } from "@/listings/resolve";
import { getPublicMapObjectInspectors } from "@/search/publicMapRead";
import type { PublicMapItem } from "@/search/types";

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

/** Each saved id against today's public record; one not listed now is absent. */
export async function savedSources(
  ids: readonly string[],
  now: Date,
): Promise<ReadonlyMap<string, SavedSource>> {
  const paths = new Map(
    ids.flatMap((id) => {
      const path = savedPathOf(id);
      return path ? [[id, path] as const] : [];
    }),
  );
  const mapIds = ids.filter(onMap);
  const [events, pages, items] = await Promise.all([
    readEventContext(),
    resolveListing([...paths.values()], now),
    mapIds.length ? getPublicMapObjectInspectors(mapIds) : null,
  ]);
  return new Map(
    ids.flatMap((id) => {
      const page = pages.get(paths.get(id) ?? "") ?? null;
      const item = items?.get(id)?.data.item;
      const source = item
        ? fromMap(item, page)
        : page
          ? fromPage(id, page, events)
          : null;
      return source && !staysOut(source.now) ? [[id, source] as const] : [];
    }),
  );
}
