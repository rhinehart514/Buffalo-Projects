// The facts one person's page is read from, gathered from the modules that own
// them (ADR 0001: the page stores nothing). Pure: callers pass what they read.
// `visitorFacts` takes only public projections and drops anything the owner
// has not let out, so a visitor's facts never hold a private line.

import type { CreditFact, LinkFact, RecordFacts, WorkFact } from "./recordView";

import type { Background } from "@/background/contracts";
import type { PublicBuilderRecordProjection } from "@/composition/publicBuilderReads";
import {
  choiceFor,
  LINKED_OWNER,
  workProjectIdOf,
  type ImportState,
} from "@/projectImport/model";
import { gridProjects } from "@/projectImport/profileGrid";
import type { Wants } from "@/wants/contracts";

function projectHref(
  handle: string,
  project: PublicBuilderRecordProjection["projects"][number],
): string {
  return `/b/${encodeURIComponent(handle)}/${encodeURIComponent(project.slug || project.id)}`;
}

function commitsWords(commits: number, capped: boolean): string | null {
  if (commits === 0) {
    return null;
  }
  return `${capped ? "over " : ""}${commits} ${commits === 1 ? "commit" : "commits"} in 30 days`;
}

/** The Grid's projects as Work: public ones, or every one the owner keeps. */
export function gridWork(
  state: ImportState | null,
  audience: "public" | "owner",
): WorkFact[] {
  if (!state) {
    return [];
  }
  return gridProjects(state, audience).map(({ project, title, isPublic }) => {
    const byPerson = project.owner === LINKED_OWNER;
    return {
      id: project.fullName,
      kind: "made",
      title,
      line: choiceFor(state, project).description ?? project.description,
      href:
        project.liveUrl ??
        (project.private || byPerson
          ? null
          : `https://github.com/${project.fullName}`),
      isPublic,
      source: byPerson ? { by: "you" } : { by: "github" },
      at: byPerson ? null : project.pushedAt,
      detail: byPerson
        ? null
        : commitsWords(project.commits30d, project.commitsCapped),
      team: choiceFor(state, project).team ?? [],
      picture: choiceFor(state, project).picture ?? null,
      site: project.liveUrl,
      activity:
        byPerson || project.commits30d === 0
          ? null
          : {
              commits: project.commits30d,
              capped: project.commitsCapped,
              byDay: (project.commitsByDay ?? []).slice(-30),
            },
    } satisfies WorkFact;
  });
}

/** Work Projects and vouches from the public record projection. */
export function recordWork(
  projection: Pick<
    PublicBuilderRecordProjection,
    "builder" | "projects" | "vouches"
  >,
): WorkFact[] {
  const handle = projection.builder.handle;
  const projects = projection.projects.map(
    (project): WorkFact => ({
      id: project.id,
      kind: "project",
      title: project.title,
      line: project.description || null,
      href: projectHref(handle, project),
      isPublic: project.privacy === "public",
      source: { by: "you" },
      at: project.lastActiveAt ?? null,
      stage: project.stageWords ?? null,
      picture: project.coverImageUrl ?? null,
      site: project.projectUrl ?? null,
    }),
  );
  const vouches = projection.vouches.flatMap((vouch): WorkFact[] =>
    vouch.text && vouch.authorName
      ? [
          {
            id: vouch.id,
            kind: "vouch",
            title: vouch.authorName,
            line: vouch.text,
            href: null,
            isPublic: vouch.hiddenBy === undefined,
            source: { by: "vouch", name: vouch.authorName },
            at: vouch.completedAt,
            held: vouch.hiddenBy === "moderation" ? true : undefined,
          },
        ]
      : [],
  );
  return [...projects, ...vouches];
}

/** Where the person is elsewhere, from the addresses they gave. */
export function linkFacts(
  builder: PublicBuilderRecordProjection["builder"],
): LinkFact[] {
  const social = builder.socialLinks ?? {};
  const github =
    social.github ??
    (builder.githubUsername
      ? `https://github.com/${encodeURIComponent(builder.githubUsername)}`
      : undefined);
  const linkedin = social.linkedin ?? builder.linkedinProfile?.profileUrl;
  return [
    { label: "Site", href: social.website ?? builder.projectUrl },
    { label: "GitHub", href: github },
    { label: "LinkedIn", href: linkedin },
    { label: "X", href: social.twitter },
  ].flatMap(({ label, href }) => (href ? [{ label, href }] : []));
}

/** What they are credited for on others' projects, as both sides agreed to show it. */
export function creditFacts(
  projection: Pick<PublicBuilderRecordProjection, "partyCredits">,
): CreditFact[] {
  return [...projection.partyCredits]
    .sort((a, b) => b.creditedAt.localeCompare(a.creditedAt))
    .map((credit) => ({
      id: credit.id,
      part: credit.partyLabel,
      title: credit.projectTitle,
      href: credit.projectPath,
      of: credit.builderName ?? null,
      at: credit.creditedAt,
    }));
}

/**
 * Everything the person made, once each. A Grid entry that has been tied to a
 * Work Project is that Project, so only the Grid entry is listed, and it opens
 * the Project's page. A Work Project with no Grid entry stands on its own, and
 * nobody's page lists a Project it may not show.
 */
export function pageWork(
  projection: Pick<
    PublicBuilderRecordProjection,
    "builder" | "projects" | "vouches"
  >,
  grid: ImportState | null,
  audience: "public" | "owner",
): WorkFact[] {
  const made = gridWork(grid, audience);
  const projectOf = (gridId: string) => {
    const projectId = grid ? workProjectIdOf(grid, gridId) : undefined;
    return projectId
      ? projection.projects.find((project) => project.id === projectId)
      : undefined;
  };
  const tied = new Set(made.flatMap((fact) => projectOf(fact.id)?.id ?? []));
  const handle = projection.builder.handle;
  return [
    ...recordWork(projection).filter(
      (fact) => fact.kind !== "project" || !tied.has(fact.id),
    ),
    ...made.map((fact): WorkFact => {
      const project = projectOf(fact.id);
      return project
        ? {
            ...fact,
            href: projectHref(handle, project),
            stage: project.stageWords ?? null,
            picture: fact.picture ?? project.coverImageUrl ?? null,
            site: fact.site ?? project.projectUrl ?? null,
          }
        : fact;
    }),
  ];
}

/**
 * What a visitor's page is read from. Wants and past roles come through only
 * when the owner turned them on; the lines behind past roles never do.
 */
export function visitorFacts(input: {
  projection: PublicBuilderRecordProjection;
  grid: ImportState | null;
  wants: Wants;
  background: Background;
  profilesOpen: boolean;
}): RecordFacts {
  const { projection, wants, background } = input;
  return {
    handle: projection.builder.handle,
    name: projection.builder.name,
    oneLiner: projection.builder.oneLiner ?? null,
    avatarUrl: projection.builder.avatarUrl ?? null,
    privacy: projection.privacy,
    links: linkFacts(projection.builder),
    lastActiveAt: projection.builder.lastActiveAt ?? null,
    profilesOpen: input.profilesOpen,
    wants: wants.shown
      ? {
          kinds: wants.wants,
          terms: wants.terms,
          shown: true,
          saidAt: wants.saidAt,
        }
      : { kinds: [], terms: {}, shown: false, saidAt: null },
    roles: background.shown
      ? {
          list: background.roles,
          lines: [],
          shown: true,
          saidAt: background.saidAt,
        }
      : { list: [], lines: [], shown: false, saidAt: null },
    work: pageWork(projection, input.grid, "public").filter(
      (fact) => fact.isPublic,
    ),
    credits: creditFacts(projection),
    hiddenProjects: 0,
  };
}

/** What the owner's page is read from: every fact, with its own setting. */
export function ownerFacts(input: {
  projection: PublicBuilderRecordProjection;
  name: string;
  oneLiner: string | null;
  grid: ImportState | null;
  wants: Wants;
  background: Background;
  profilesOpen: boolean;
}): RecordFacts {
  const { projection, wants, background } = input;
  return {
    handle: projection.builder.handle,
    name: input.name,
    oneLiner: input.oneLiner,
    avatarUrl: projection.builder.avatarUrl ?? null,
    privacy: projection.privacy,
    links: linkFacts(projection.builder),
    lastActiveAt: projection.builder.lastActiveAt ?? null,
    profilesOpen: input.profilesOpen,
    wants: {
      kinds: wants.wants,
      terms: wants.terms,
      shown: wants.shown,
      saidAt: wants.saidAt,
    },
    roles: {
      list: background.roles,
      lines: background.lines,
      shown: background.shown,
      saidAt: background.saidAt,
    },
    work: pageWork(projection, input.grid, "owner"),
    credits: creditFacts(projection),
    hiddenProjects: projection.hiddenProjectCount ?? 0,
  };
}
