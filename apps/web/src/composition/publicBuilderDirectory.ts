import type { WorkEntry } from "@buffalo/schema";

import { listPublicBuilders } from "@/builders/service";
import { buildProofVisibilitySummary } from "@/composition/proofVisibility";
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
import { getWorkEntries } from "@/projects/workEntries";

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
  /**
   * The public site each of those projects names, by project id, as a host
   * ("example.com"): its mark draws the project's thumb. Kept apart from
   * `projects` so the public JSON keeps its shape.
   */
  readonly projectSites: Readonly<Record<string, string>>;
  readonly visibleProjectCount: number;
  readonly publicWorkEntryCount: number;
  readonly proofVisibility: ProofVisibilitySummary;
  readonly lastActiveAt: Date | null;
}

export interface PublicBuilderDirectoryDependencies {
  readonly listPublicBuilders: () => Promise<BuilderReadModel[]>;
  readonly getBuilderProjects: (uid: string) => Promise<Project[]>;
  readonly getPublicWorkEntries: (uid: string) => Promise<WorkEntry[]>;
}

const defaultDependencies: PublicBuilderDirectoryDependencies = {
  listPublicBuilders,
  getBuilderProjects,
  getPublicWorkEntries: (uid) =>
    getWorkEntries(uid, { publicOnly: true, limit: 20 }),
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

/** A project's public site as a host, or null when it names none. */
function siteHost(url: string | null | undefined): string | null {
  if (!url) {
    return null;
  }
  try {
    return new URL(url).hostname || null;
  } catch {
    return null;
  }
}

function publicProjectHref(handle: string, project: Project): string {
  return `/b/${handle}/${project.slug || project.id}`;
}

async function summarizeBuilder(
  builder: BuilderReadModel,
  deps: PublicBuilderDirectoryDependencies,
): Promise<PublicBuilderDirectoryEntry> {
  const [projects, workEntries] = await Promise.all([
    deps.getBuilderProjects(builder.uid),
    deps.getPublicWorkEntries(builder.uid),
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
    projectSites: Object.fromEntries(
      visibleProjects.slice(0, 3).flatMap((project) => {
        const host = siteHost(project.projectUrl);
        return host ? [[project.id, host]] : [];
      }),
    ),
    visibleProjectCount: visibleProjects.length,
    publicWorkEntryCount: publicWorkEntries.length,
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
