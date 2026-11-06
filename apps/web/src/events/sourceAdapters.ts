import { icsAdapter } from "./adapters/ics";
import { jsonldAdapter } from "./adapters/jsonld";
import { libcalAdapter } from "./adapters/libcal";
import { pageAdapter } from "./adapters/page";
import { sheasAdapter } from "./adapters/sheas";
import { squarespaceAdapter } from "./adapters/squarespace";
import { tribeAdapter } from "./adapters/tribe";
import type { EventFeed } from "./feeds";
import type { EventSourceAdapter } from "./readerContract";

export const EVENT_SOURCE_ADAPTERS = {
  ics: icsAdapter,
  squarespace: squarespaceAdapter,
  jsonld: jsonldAdapter,
  tribe: tribeAdapter,
  libcal: libcalAdapter,
  sheas: sheasAdapter,
  page: pageAdapter,
} satisfies Record<EventFeed["format"], EventSourceAdapter>;

/** Page discovery order: structured calendars first, the text-only page reader last. */
export const EVENT_SOURCE_DISCOVERY = [
  tribeAdapter,
  icsAdapter,
  jsonldAdapter,
  pageAdapter,
] satisfies EventSourceAdapter[];
