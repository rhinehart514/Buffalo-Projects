import type { WorkEntry } from "@buffalo/schema";

import { NO_BACKGROUND } from "@/background/contracts";
import { listPublicBuilders } from "@/builders/service";
import { buildProofVisibilitySummary } from "@/composition/proofVisibility";
import {
  resolvePublicBuilderRecord,
  type PublicBuilderRecordProjection,
} from "@/composition/publicBuilderReads";
import type {
  BuilderReadModel,
  ProofVisibilitySummary,
} from "@/domain/builderContract";
import { resolveBuilderPrivacy } from "@/domain/builderPrivacy";
import type { Project } from "@/domain/projectContract";
import { publicProfilesOpen } from "@/domain/publicProfiles";
import { visitorFacts } from "@/profile/public/record/recordFacts";
import { recordView } from "@/profile/public/record/recordView";
import type { ImportState } from "@/projectImport/model";
import { readImportState } from "@/projectImport/store";
import {
  getBuilderProjects,
  isProjectVisibleOnBuilderPage,
} from "@/projects/repository";
import { resolveVisibleProjectIds } from "@/projects/visibility";
import { getWorkEntries } from "@/projects/workEntries";
import { getSiteUrl } from "@/utils/env";
import { NO_WANTS } from "@/wants/contracts";

/** Anonymous-safe summary of one opted-in Builder for directory surfaces. */
export interface PublicBuilderDirectoryEntry {
  readonly handle: string;
  readonly name: string;
  readonly oneLiner: string | null;
  readonly track: BuilderReadModel["track"];
  readonly tags: readonly string[];
  readonly avatarUrl: string | null;
  readonly mode: BuilderReadModel["mode"];
  /** Up to three visible projects, newest ordering from the repository. */
  readonly projects: readonly {
    readonly id: string;
    readonly slug: string | null;
    readonly title: string;
    readonly href: string;
  }[];
  readonly visibleProjectCount: number;
  readonly publicWorkEntryCount: number;
  /** The Work on their public page, counted exactly as the page counts it. */
  readonly workCount: number;
  /** The first three pieces of that Work, in the page's order. */
  readonly work: readonly {
    readonly id: string;
    readonly title: string;
    readonly href: string | null;
  }[];
  readonly proofVisibility: ProofVisibilitySummary;
  readonly lastActiveAt: Date | null;
}

export interface PublicBuilderDirectoryDependencies {
  readonly listPublicBuilders: () => Promise<BuilderReadModel[]>;
  readonly getBuilderProjects: (uid: string) => Promise<Project[]>;
  readonly getPublicWorkEntries: (uid: string) => Promise<WorkEntry[]>;
  /** The anonymous read `/b/[handle]` renders from. */
  readonly readPublicRecord: (
    handle: string,
  ) => ReturnType<typeof resolvePublicBuilderRecord>;
  readonly readGrid: (uid: string) => Promise<ImportState | null>;
}

const defaultDependencies: PublicBuilderDirectoryDependencies = {
  listPublicBuilders,
  getBuilderProjects,
  getPublicWorkEntries: (uid) =>
    getWorkEntries(uid, { publicOnly: true, limit: 20 }),
  readPublicRecord: (handle) =>
    resolvePublicBuilderRecord({ handle, siteUrl: getSiteUrl(), mode: "full" }),
  readGrid: readImportState,
};

/**
 * A Builder belongs on public directory surfaces only when they chose
 * `public` privacy and did not opt out of listings. `link` profiles stay
 * reachable by URL but are never listed or indexed. The storage query
 * applies this rule too; repeating it here keeps an anonymous read from
 * widening if that query changes.
 */
export function isListableBuilder(
  builder: Pick<BuilderReadModel, "privacy" | "showInDirectory" | "handle">,
): boolean {
  return (
    resolveBuilderPrivacy(builder.privacy) === "public" &&
    builder.showInDirectory !== false &&
    Boolean(builder.handle)
  );
}

/**
 * The Work a visitor reads on `/b/[handle]`, through the same facts and view
 * the page renders, so the directory never counts differently than the page.
 * Null when that page does not open for an anonymous visitor.
 */
async function publicPageWork(
  builder: BuilderReadModel,
  deps: PublicBuilderDirectoryDependencies,
) {
  const [record, grid] = await Promise.all([
    deps.readPublicRecord(builder.handle),
    deps.readGrid(builder.uid),
  ]);
  if (record.status === "unavailable") {
    throw new Error(`Public record for ${builder.handle} is unavailable`);
  }
  if (record.status === "not-found") {
    return null;
  }
  // The full read always yields the full projection.
  const projection = record.value as PublicBuilderRecordProjection;
  return recordView(
    visitorFacts({
      projection,
      grid,
      wants: NO_WANTS,
      background: NO_BACKGROUND,
      profilesOpen: true,
    }),
    "visitor",
  ).work;
}

function publicProjectHref(handle: string, project: Project): string {
  return `/b/${handle}/${project.slug || project.id}`;
}

async function summarizeBuilder(
  builder: BuilderReadModel,
  deps: PublicBuilderDirectoryDependencies,
): Promise<PublicBuilderDirectoryEntry | null> {
  const [projects, workEntries, pageWork] = await Promise.all([
    deps.getBuilderProjects(builder.uid),
    deps.getPublicWorkEntries(builder.uid),
    publicPageWork(builder, deps),
  ]);
  if (pageWork === null) {
    return null;
  }
  // An anonymous reader has no share token, so visibility resolves through
  // the single chokepoint with `token` omitted. The project list, counts, and
  // proof summary all read this one set; none re-derives the rule.
  const visibleProjectIds = new Set(
    [...resolveVisibleProjectIds(builder.uid, projects)].filter((id) => {
      const project = projects.find((candidate) => candidate.id === id);
      return project
        ? isProjectVisibleOnBuilderPage(project, builder.uid)
        : false;
    }),
  );
  const visibleProjects = projects.filter((project) =>
    visibleProjectIds.has(project.id),
  );
  // A public update attached to a hidden project would reveal that project.
  const publicWorkEntries = workEntries.filter(
    (entry) =>
      entry.visibility === "public" &&
      (!entry.projectId || visibleProjectIds.has(entry.projectId)),
  );
  return {
    handle: builder.handle,
    name: builder.name,
    oneLiner: builder.oneLiner ?? null,
    track: builder.track,
    tags: builder.tags ?? [],
    avatarUrl: builder.avatarUrl ?? null,
    mode: builder.mode,
    projects: visibleProjects.slice(0, 3).map((project) => ({
      id: project.id,
      slug: project.slug ?? null,
      title: project.title,
      href: publicProjectHref(builder.handle, project),
    })),
    visibleProjectCount: visibleProjects.length,
    publicWorkEntryCount: publicWorkEntries.length,
    workCount: pageWork.length,
    work: pageWork.slice(0, 3).map((row) => ({
      id: row.id,
      title: row.title,
      href: row.href,
    })),
    proofVisibility: buildProofVisibilitySummary({
      builder,
      projects,
      workEntries: publicWorkEntries,
      visibleProjectIds,
    }),
    lastActiveAt:
      builder.lastActiveAt instanceof Date ? builder.lastActiveAt : null,
  };
}

/**
 * Opted-in public Builders whose public page opens and shows Work, most
 * recently active first. Private, link-only, unlisted, and empty profiles
 * never appear. Storage failures propagate so each surface can choose its own
 * degraded state.
 */
export async function listPublicBuilderDirectory(
  options: { readonly limit?: number } = {},
  deps: PublicBuilderDirectoryDependencies = defaultDependencies,
): Promise<PublicBuilderDirectoryEntry[]> {
  if (!publicProfilesOpen()) {
    return [];
  }
  const builders = (await deps.listPublicBuilders())
    .filter(isListableBuilder)
    .slice(0, options.limit ?? 100);
  const entries = await Promise.all(
    builders.map((builder) => summarizeBuilder(builder, deps)),
  );
  return entries.filter(
    (entry): entry is PublicBuilderDirectoryEntry =>
      entry !== null && entry.workCount > 0,
  );
}
