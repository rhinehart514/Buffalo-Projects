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

export const EVENT_SOURCE_DISCOVERY = Object.values(EVENT_SOURCE_ADAPTERS)
  .filter((adapter) => adapter.discover !== undefined)
  .sort(
    (left, right) => (left.discoveryOrder ?? 0) - (right.discoveryOrder ?? 0),
  );
