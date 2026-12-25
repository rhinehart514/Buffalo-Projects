import { isFindsEnabled } from "./config";
import type { FindKind } from "./contracts";
import { findExtractionRunner } from "./extractionRuntime";
import { readFindPage } from "./findPage";
import type { FindDependencies, ListedPage } from "./finds";
import { createInboxStore } from "./store";

import { eventUpcomingDate } from "@/events/publicIndex";
import { readEventContext } from "@/events/readContext";
import { fundingProgramPath, listOpenFunding } from "@/funding/catalog";
import { eventPath, organizationPath } from "@/lib/pagePaths";
import { agentPageUrl } from "@/lib/publicPages";
import { listPublicOrganizationProjections } from "@/organizations/capabilities";
import { listSellingPlaces, sellingPlacePath } from "@/selling/catalog";
import { adminDb } from "@/services/firebaseAdmin";
import { enforce, GLOBAL_RATE_LIMIT_KEY } from "@/services/http/rateLimit";

async function listedPages(kind: FindKind): Promise<ListedPage[]> {
  if (kind === "event") {
    const { events, today } = await readEventContext();
    return events
      .filter((event) => eventUpcomingDate(event, today) !== null)
      .map((event) => ({
        name: event.name,
        url: agentPageUrl(eventPath(event.id)),
        sources: [event.sourceUrl, event.ticketUrl ?? null],
      }));
  }
  if (kind === "funding") {
    return listOpenFunding().map((program) => ({
      name: program.name,
      url: agentPageUrl(fundingProgramPath(program.id)),
      sources: [program.sourceUrl, program.applyUrl],
    }));
  }
  if (kind === "place-to-sell") {
    return listSellingPlaces().map((place) => ({
      name: place.name,
      url: agentPageUrl(sellingPlacePath(place.id)),
      sources: [place.answer, ...place.facts, ...place.earlier].map((said) =>
        said?.source.kind === "page" ? said.source.url : null,
      ),
    }));
  }
  return (await listPublicOrganizationProjections()).map(
    ({ organization }) => ({
      name: organization.displayName,
      url: agentPageUrl(organizationPath(organization.slug)),
      sources: [organization.canonicalWebsite],
    }),
  );
}

export interface PublicFinds extends FindDependencies {
  /** One caller's budget, spent on every call. */
  readonly limit: () => Promise<Response | null>;
}

/** What share_find runs on; undefined while the gate is off, so no tool. */
export function publicFinds(identifier: string): PublicFinds | undefined {
  if (!isFindsEnabled()) {
    return undefined;
  }
  return {
    limit: () => enforce("api.find-share-public", identifier),
    limitAll: () => enforce("api.find-share-global-day", GLOBAL_RATE_LIMIT_KEY),
    listed: listedPages,
    readPage: readFindPage,
    store: createInboxStore(adminDb),
    jev: findExtractionRunner(),
    published: async () => (await readEventContext()).records,
    now: () => new Date(),
  };
}
