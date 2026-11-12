import { searchEvents } from "../../events/searchRequests.mjs";
import { searchJobs, widerJobSearch } from "../../jobs/searchRequests.mjs";
import { searchResources } from "../../opportunityActions/searchRequests.mjs";
import {
  presentEvents,
  presentHome,
  presentJobs,
  presentResources,
  presentUnfurl,
} from "./presentation.mjs";
import { readPreview } from "./unfurl.mjs";

/**
 * Searching a validated request and turning the result into a Slack draft.
 * The domains own the facts; this only composes them for Slack.
 *
 * `cache` is the shared on-disk source cache; `judge` optionally orders event
 * candidates (Jev relevance, capped and allowlisted by its caller).
 */
export function createAnswers({ cache, judge } = {}) {
  return {
    events: async (criteria, now, text) =>
      presentEvents(
        await searchEvents(criteria, now, undefined, {
          cache,
          judge,
          request: judge ? text : undefined,
        }),
      ),
    jobs: async (criteria) => {
      const result = await searchJobs(criteria, { cache });
      // A dead end offers the nearest search that has openings.
      if (!result.matches.length && !result.unavailable)
        result.wider = await widerJobSearch(criteria).catch(() => null);
      return presentJobs(result);
    },
    resources: async (criteria) =>
      presentResources(await searchResources(criteria, { cache })),
    home: async (now) => {
      const [events, jobs] = await Promise.allSettled([
        searchEvents("events this week", now, undefined, { cache }),
        searchJobs({ limit: 5 }, { cache }),
      ]);
      return presentHome({
        events:
          events.status === "fulfilled" && events.value.matches
            ? events.value
            : null,
        jobs: jobs.status === "fulfilled" ? jobs.value : null,
      });
    },
    preview: async (target) => presentUnfurl(await readPreview(target)),
  };
}
