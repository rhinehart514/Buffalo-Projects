import definitions from "../sourceDefinitions.json";

import type { FinderDeps } from "./detect";
import { registeredSources } from "./registered";
import { createFinderWeb } from "./web";

import { todayIso } from "@/time/buffaloDate";

/**
 * The finder reading the live web. A repair looks for a new home for a source
 * we already read, so that one is left out of what counts as registered. The
 * caller passes the key two names of one employer share.
 */
export function liveFinderDeps(
  identityKey: (name: string) => string,
  except?: string,
): FinderDeps {
  return {
    web: createFinderWeb(),
    registered: registeredSources(
      identityKey,
      definitions.filter(({ source }) => source.sourceId !== except),
    ),
    today: todayIso(new Date()),
  };
}
