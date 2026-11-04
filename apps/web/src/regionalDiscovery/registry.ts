import { EVENT_FEEDS } from "../events/feeds";
import { JOB_COLLECTOR_CONFIGS } from "../jobs/collectorConfigs";
import { isEmployerNameOptedOut } from "../jobs/employerOptOuts";

import type { RegionalDiscoveryEngine } from "./engine";

/** Existing domain owners keep collecting and publishing their records. Their
 * public source registry supplies starting infrastructure, without converting
 * a source review into authority for new collection or publication. */
export function seedExistingInfrastructure(
  engine: RegionalDiscoveryEngine,
): number {
  if (engine.region.id !== "wny") {
    return 0;
  }
  let added = 0;
  for (const source of JOB_COLLECTOR_CONFIGS) {
    if (
      !isEmployerNameOptedOut(source.organization) &&
      engine.addSource(
        source.sourceUrl,
        null,
        "existing public acquisition registry",
      )
    ) {
      added++;
    }
  }
  for (const feed of EVENT_FEEDS) {
    if (engine.addSource(feed.url, null, "existing public feed registry")) {
      added++;
    }
  }
  return added;
}
