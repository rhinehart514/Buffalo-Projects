import type { LinkView } from "@/exchanges/contracts";
import { agoWords } from "@/projectRecord/check/productState";
import type { ProjectView } from "@/projectRecord/publicRead";

/**
 * A shared project as its link page shows it: the record's link read, never
 * a copy. Pure, so it is tested without the store.
 */

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./u, "");
  } catch {
    return url;
  }
}

const isHttp = (url: string | null): url is string =>
  url !== null && /^https?:\/\//iu.test(url);

/** Where a reader goes to open the project: its site, else a repository its owner shows. */
export function openAddress(view: Pick<ProjectView, "sources">): string | null {
  const site = view.sources.find(
    (source) => source.kind === "site" && isHttp(source.url),
  );
  const repo = view.sources.find(
    (source) => source.kind === "repo" && isHttp(source.url),
  );
  return site?.url ?? repo?.url ?? null;
}

/** The record's link read, in the shape a shared link's page shows. */
export function linkProject(
  view: Pick<
    ProjectView,
    "name" | "description" | "picture" | "sources" | "facts"
  >,
  nowMs: number,
): NonNullable<LinkView["project"]> {
  const site = view.sources.find(
    (source) => source.kind === "site" && isHttp(source.url),
  );
  return {
    name: view.name,
    sub: view.description,
    liveUrl: site?.url ? hostOf(site.url) : null,
    openUrl: openAddress(view),
    picture: Boolean(view.picture),
    facts: view.facts
      .filter((fact) => fact.sourced)
      .map((fact) => ({
        says: `${fact.name}: ${[fact.value, fact.unit].filter(Boolean).join(" ")}`,
        behind: `${fact.source?.label ?? "The project"} · checked ${agoWords(fact.checkedAt, nowMs)}`,
      })),
  };
}
