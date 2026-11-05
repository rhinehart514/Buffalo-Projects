import type { Vouch, WorkEntry } from "@buffalo/schema";

import type {
  BuilderReadModel,
  ProofVisibilitySummary,
} from "@/domain/builderContract";
import { resolveBuilderPrivacy } from "@/domain/builderPrivacy";
import type { Project } from "@/domain/projectContract";
import { publicProfilesOpen } from "@/domain/publicProfiles";
import {
  getBuilderProjects,
  isProjectVisibleOnBuilderPage,
} from "@/projects/repository";
import { resolveVisibleProjectIds } from "@/projects/visibility";
import { listPublicBuilders } from "@/services/domainService";
import { buildProofVisibilitySummary } from "@/services/proofVisibilityService";
import { getVouchesForBuilder } from "@/services/vouchService";
import { getWorkEntries } from "@/services/workEntryService";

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
  readonly proofVisibility: ProofVisibilitySummary;
  readonly lastActiveAt: Date | null;
}

export interface PublicBuilderDirectoryDependencies {
  readonly listPublicBuilders: () => Promise<BuilderReadModel[]>;
  readonly getBuilderProjects: (uid: string) => Promise<Project[]>;
  readonly getPublicWorkEntries: (uid: string) => Promise<WorkEntry[]>;
  readonly getVouches: (uid: string) => Promise<Vouch[]>;
}

const defaultDependencies: PublicBuilderDirectoryDependencies = {
  listPublicBuilders,
  getBuilderProjects,
  getPublicWorkEntries: (uid) =>
    getWorkEntries(uid, { publicOnly: true, limit: 20 }),
  getVouches: getVouchesForBuilder,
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

/** A listed record needs something to show: a visible project or public update. */
export function hasPublicRecord(
  entry: Pick<
    PublicBuilderDirectoryEntry,
    "visibleProjectCount" | "publicWorkEntryCount"
  >,
): boolean {
  return entry.visibleProjectCount > 0 || entry.publicWorkEntryCount > 0;
}

function publicProjectHref(handle: string, project: Project): string {
  return `/b/${handle}/${project.slug || project.id}`;
}

async function summarizeBuilder(
  builder: BuilderReadModel,
  deps: PublicBuilderDirectoryDependencies,
): Promise<PublicBuilderDirectoryEntry> {
  const [projects, workEntries, vouches] = await Promise.all([
    deps.getBuilderProjects(builder.uid),
    deps.getPublicWorkEntries(builder.uid),
    deps.getVouches(builder.uid),
  ]);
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
    proofVisibility: buildProofVisibilitySummary({
      builder,
      projects,
      workEntries: publicWorkEntries,
      vouches,
      visibleProjectIds,
    }),
    lastActiveAt:
      builder.lastActiveAt instanceof Date ? builder.lastActiveAt : null,
  };
}

/**
 * Opted-in public Builders with at least one visible project or public work
 * entry, most recently active first. Private, link-only, unlisted, and empty
 * profiles never appear. Storage failures propagate so each surface can
 * choose its own degraded state.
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
  return entries.filter(hasPublicRecord);
}
