import definitions from "../sourceDefinitions.json";

import type { FinderDeps } from "./detect";
import { registeredSources } from "./registered";
import { createFinderWeb } from "./web";

import { employerIdentityKey } from "@/reports/employerCoverage";
import { todayIso } from "@/time/buffaloDate";

/**
 * The finder reading the live web. A repair looks for a new home for a source
 * we already read, so that one is left out of what counts as registered.
 */
export function liveFinderDeps(except?: string): FinderDeps {
  return {
    web: createFinderWeb(),
    registered: registeredSources(
      employerIdentityKey,
      definitions.filter(({ source }) => source.sourceId !== except),
    ),
    today: todayIso(new Date()),
  };
}
