import type { ProjectPage } from "@/projectRecord/publicRead";
import { formatBuffaloDate } from "@/time/buffaloDate";

/**
 * What a project link carries to the browser: the project's own evidence.
 * Never who owns it, their handle or their name (a first account's name is
 * read from its email), and never the address of anyone's own page.
 */
export interface SharedProject {
  readonly name: string;
  readonly description: string;
  readonly stage: ProjectPage["project"]["stage"];
  readonly picture: string | null;
  readonly lastSourcedAt: string | null;
  readonly sources: ProjectPage["project"]["sources"];
  readonly facts: ProjectPage["project"]["facts"];
  readonly lines: ProjectPage["project"]["lines"];
  /** A source on it is left out until its owner confirms it is theirs. */
  readonly unconfirmed: boolean;
}

/**
 * Only the project's own evidence crosses to the browser. The owner's name,
 * handle, contact and page address stay here, so nothing in the page or its
 * payload says who anyone is. The link's page and the Share panel's "They
 * see" both read this, so the owner is shown what the reader is.
 */
export function sharedProject({ project }: ProjectPage): SharedProject {
  return {
    name: project.name,
    description: project.description,
    stage: project.stage,
    picture: project.picture,
    lastSourcedAt: project.lastSourcedAt,
    sources: project.sources,
    // The page links no fact, so its address stays here.
    facts: project.facts.map((fact) => ({ ...fact, url: null })),
    lines: project.lines.filter((line) => line.published),
    unconfirmed: project.unconfirmed ?? false,
  };
}

/** The owner's words under the name, unless they only repeat it. */
export function ledeOf(
  project: Pick<SharedProject, "name" | "description">,
): string | null {
  const words = project.description.trim();
  const same = (text: string) => text.toLowerCase().replace(/[.\s]+$/u, "");
  return words && same(words) !== same(project.name) ? words : null;
}

/**
 * With no line shown, say what its Stage rests on instead of a zero: an
 * idea no source has checked, one whose owner hasn't confirmed its source,
 * or when and where it was last checked.
 */
export function nothingShownLine(project: SharedProject): string {
  const source = project.sources[0];
  if (project.unconfirmed && !project.lastSourcedAt) {
    return "Its owner hasn’t confirmed that its source is theirs yet, so nothing read from it shows here.";
  }
  if (!source || !project.lastSourcedAt) {
    return "An idea, not yet checked against a source. Stage moves only when a repo, site or payment says so.";
  }
  return `Checked ${formatBuffaloDate(project.lastSourcedAt, { month: "short", year: undefined })} from ${source.label}.`;
}
