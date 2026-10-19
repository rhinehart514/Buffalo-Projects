import {
  serializePublicDate,
  toPublicClientBuilder,
  toPublicClientGithubActivity,
  toPublicClientProject,
  toPublicClientProjects,
  toPublicClientVouches,
  toPublicClientWorkEntries,
} from "@/composition/publicBuilderProjection";
import type {
  PublicBuilderClient,
  PublicGitHubActivity,
  PublicProjectClient,
  PublicVouchClient,
  PublicWorkEntryClient,
} from "@/composition/publicBuilderTypes";
import {
  resolveBuilderPrivacy,
  type BuilderPrivacy,
} from "@/domain/builderPrivacy";
import { filterGithubStatsToVisibleProjects } from "@/lib/publicGithubStats";
import type { PublicEngagementCredit } from "@/projectEngagements/contracts";
import { listProfileCredits } from "@/projectEngagements/service";
import {
  getBuilderProjects,
  getProjectById,
  isProjectVisibleOnBuilderPage,
} from "@/projects/repository";
import type { ShownSkill, SkillReader } from "@/projects/skills";
import { shareSkillsRoom } from "@/projects/skills/readers";
import { skillsService } from "@/projects/skills/server";
import {
  hasActiveProjectShareToken,
  resolveVisibleProjectIds,
} from "@/projects/visibility";
import {
  getBuilderByHandle,
  getProjectOwnerCredits,
  type ProjectOwnerCredit,
} from "@/services/domainService";
import { getVouchesForBuilder } from "@/services/vouchService";
import { getPublicWorkLog, getWorkEntries } from "@/services/workEntryService";
import { listShipsByOwner } from "@/shipped/repository";
import { toProfileShip, type ProfileShip } from "@/shipped/shipLog";
import type { BuilderReadModel, GitHubStats, Project } from "@/types/domain";

export type PublicReadCacheScope = "public" | "private";

export type PublicReadResult<T> =
  | { readonly status: "found"; readonly value: T }
  | { readonly status: "not-found" }
  | {
      readonly status: "unavailable";
      readonly cause: "identity" | "aggregates";
    };

export interface PublicBuilderIdentityProjection {
  readonly builder: PublicBuilderClient;
  readonly privacy: BuilderPrivacy;
  readonly theme?: string;
  readonly profileToken?: string;
  readonly profileUrl: string;
  readonly jsonUrl: string;
  readonly cacheScope: PublicReadCacheScope;
  readonly agentIdentity: {
    readonly seekingTypes: readonly string[];
    readonly metric: { readonly label: string; readonly value: string } | null;
    readonly createdAt: string | null;
  };
}

export interface PublicOwnerCredit {
  readonly handle: string | null;
  readonly name: string;
  readonly role: "owner" | "co_owner";
  readonly contribution: string | null;
}

export interface PublicBuilderRecordProjection extends PublicBuilderIdentityProjection {
  readonly projects: readonly PublicProjectClient[];
  readonly vouches: readonly PublicVouchClient[];
  readonly workEntries: readonly PublicWorkEntryClient[];
  readonly ownerCreditsByProject: Readonly<
    Record<string, readonly PublicOwnerCredit[]>
  >;
  /**
   * Projects this reader cannot see. Present only for the owner's preview or a
   * reader holding a valid share token; anonymous readers never learn it.
   */
  readonly hiddenProjectCount?: number;
  readonly shownSkills?: readonly ShownSkill[];
  /** Organization credits on visible public Projects, rechecked at read time. */
  readonly organizationCredits: readonly PublicEngagementCredit[];
  /** Ship-log posts this person chose to put on their profile. */
  readonly ships?: readonly ProfileShip[];
}

export interface PublicProjectRecordProjection {
  readonly builder: PublicBuilderClient;
  readonly project: PublicProjectClient;
  readonly vouches: readonly PublicVouchClient[];
  readonly workEntries: readonly PublicWorkEntryClient[];
  readonly gitHubActivity: PublicGitHubActivity | null;
  readonly builderHref: string | null;
  readonly routeToken?: string;
  readonly projectPath: string;
  readonly cacheScope: PublicReadCacheScope;
}

export interface PublicBuilderReadDependencies {
  getBuilder: typeof getBuilderByHandle;
  getProjects: typeof getBuilderProjects;
  getProject: typeof getProjectById;
  getVouches: typeof getVouchesForBuilder;
  getPublicWork: typeof getPublicWorkLog;
  getProjectWork: typeof getWorkEntries;
  getOwnerCredits: typeof getProjectOwnerCredits;
  getShownSkills?: (uid: string, reader: SkillReader) => Promise<ShownSkill[]>;
  shareRoom?: (builderId: string, readerId: string) => Promise<boolean>;
  getOrganizationCredits: typeof listProfileCredits;
  getShips?: typeof listShipsByOwner;
}

const DEFAULT_DEPENDENCIES: PublicBuilderReadDependencies = {
  getBuilder: getBuilderByHandle,
  getProjects: getBuilderProjects,
  getProject: getProjectById,
  getVouches: getVouchesForBuilder,
  getPublicWork: getPublicWorkLog,
  getProjectWork: getWorkEntries,
  getOwnerCredits: getProjectOwnerCredits,
  getShownSkills: skillsService.readShownSkills,
  shareRoom: shareSkillsRoom,
  getOrganizationCredits: listProfileCredits,
  getShips: listShipsByOwner,
};

function publicProfileToken(
  builder: BuilderReadModel,
  token?: string,
): string | undefined {
  return token && builder.privacy === "link" && builder.shareToken === token
    ? token
    : undefined;
}

function profileUrl(siteUrl: string, handle: string, token?: string): string {
  return `${siteUrl}/b/${handle}${token ? `?token=${encodeURIComponent(token)}` : ""}`;
}

function profileJsonUrl(
  siteUrl: string,
  handle: string,
  token?: string,
): string {
  return `${siteUrl}/b/${handle}/json${token ? `?token=${encodeURIComponent(token)}` : ""}`;
}

function identityProjection(
  builder: BuilderReadModel,
  input: { handle: string; token?: string; siteUrl: string },
  githubStats: GitHubStats | null | undefined = builder.githubStats,
): PublicBuilderIdentityProjection {
  const token = publicProfileToken(builder, input.token);
  const projection: {
    -readonly [Key in keyof PublicBuilderIdentityProjection]: PublicBuilderIdentityProjection[Key];
  } = {
    builder: toPublicClientBuilder(builder, { githubStats }),
    privacy: resolveBuilderPrivacy(builder.privacy),
    profileUrl: profileUrl(input.siteUrl, input.handle, token),
    jsonUrl: profileJsonUrl(input.siteUrl, input.handle, token),
    cacheScope: input.token ? "private" : "public",
    agentIdentity: {
      seekingTypes: [...(builder.seekingTypes ?? [])],
      metric:
        builder.metricLabel && builder.metricValue
          ? { label: builder.metricLabel, value: builder.metricValue }
          : null,
      createdAt: serializePublicDate(builder.createdAt) ?? null,
    },
  };
  if (builder.theme) {
    projection.theme = builder.theme;
  }
  if (token) {
    projection.profileToken = token;
  }
  return projection;
}

function visibleProjectIdsFor(
  builderId: string,
  projects: readonly Project[],
  token?: string,
): Set<string> {
  const admitted = resolveVisibleProjectIds(builderId, [...projects], token);
  return new Set(
    projects
      .filter(
        (project) =>
          admitted.has(project.id) &&
          isProjectVisibleOnBuilderPage(project, builderId),
      )
      .map((project) => project.id),
  );
}

function hasProjectScope(
  projectId: string | undefined,
  visibleProjectIds: ReadonlySet<string>,
): boolean {
  return !projectId || visibleProjectIds.has(projectId);
}

function publicOwnerCredits(
  credits: readonly ProjectOwnerCredit[],
): readonly PublicOwnerCredit[] {
  return credits.map((credit) => ({
    handle: credit.handle,
    name: credit.name,
    role: credit.isStorageOwner ? "owner" : "co_owner",
    contribution: credit.contribution ?? null,
  }));
}

async function fullBuilderRecordProjection(
  builder: BuilderReadModel,
  input: {
    readonly handle: string;
    readonly token?: string;
    readonly siteUrl: string;
    readonly readerUid?: string;
    readonly includeHiddenProjectCount?: boolean;
  },
  dependencies: PublicBuilderReadDependencies,
): Promise<PublicReadResult<PublicBuilderRecordProjection>> {
  try {
    const [projects, vouches] = await Promise.all([
      dependencies.getProjects(builder.uid),
      dependencies.getVouches(builder.uid),
    ]);
    const visibleIds = visibleProjectIdsFor(builder.uid, projects, input.token);
    const visibleProjects = projects.filter((project) =>
      visibleIds.has(project.id),
    );
    const workEntries = await dependencies.getPublicWork(builder.uid, {
      visibleProjectIds: visibleIds,
      limit: 50,
    });
    const visibleVouches = vouches.filter((vouch) =>
      hasProjectScope(vouch.projectId, visibleIds),
    );
    // Audience membership is checked from current records. It never grants access
    // to private entries or to another project's evidence.
    const memberProjectIds = new Set(
      input.readerUid
        ? projects
            .filter(
              (project) =>
                project.builderId === input.readerUid ||
                project.coOwnerIds?.includes(input.readerUid!) ||
                project.collaboratorIds?.includes(input.readerUid!),
            )
            .map((project) => project.id)
        : [],
    );
    const roomMember =
      input.readerUid && dependencies.shareRoom
        ? await dependencies
            .shareRoom(builder.uid, input.readerUid)
            .catch(() => false)
        : false;
    const skillReader: SkillReader = {
      kind: "public",
      visibleProjectIds: new Set([...visibleIds, ...memberProjectIds]),
      community: memberProjectIds.size > 0 || roomMember,
    };
    const shownSkills =
      (await dependencies
        .getShownSkills?.(builder.uid, skillReader)
        .catch(() => [])) ?? [];

    const credits = await Promise.all(
      visibleProjects
        .filter((project) => (project.coOwnerIds?.length ?? 0) > 0)
        .map(
          async (project) =>
            [
              project.id,
              publicOwnerCredits(
                await dependencies
                  .getOwnerCredits(project, { pageOwnerUid: builder.uid })
                  .catch(() => []),
              ),
            ] as const,
        ),
    );
    // Credits are additive: an outage drops them, never the profile.
    let organizationCredits: readonly PublicEngagementCredit[] = [];
    try {
      organizationCredits = await dependencies.getOrganizationCredits(
        visibleProjects
          .filter((project) => project.privacy === "public")
          .map((project) => ({
            ownerId: project.builderId || builder.uid,
            projectId: project.id,
            projectPath: `/b/${encodeURIComponent(builder.handle)}/${encodeURIComponent(project.slug || project.id)}`,
          })),
      );
    } catch (error) {
      console.error("[profile] organization credits unavailable", error);
    }
    // Ships are additive too: an outage drops the section, never the profile.
    // They show only on a public profile, never through a share link.
    let ships: readonly ProfileShip[] = [];
    try {
      if (resolveBuilderPrivacy(builder.privacy) === "public") {
        ships = ((await dependencies.getShips?.(builder.uid)) ?? []).map(
          toProfileShip,
        );
      }
    } catch (error) {
      console.error("[profile] ships unavailable", error);
    }
    const identity = identityProjection(
      builder,
      input,
      filterGithubStatsToVisibleProjects(builder.githubStats, visibleProjects),
    );
    const record: PublicBuilderRecordProjection = {
      ...identity,
      cacheScope: input.readerUid ? "private" : identity.cacheScope,
      shownSkills,
      projects: toPublicClientProjects(visibleProjects),
      vouches: toPublicClientVouches(visibleVouches),
      workEntries: toPublicClientWorkEntries(workEntries),
      ownerCreditsByProject: Object.fromEntries(
        credits.filter(([, owners]) => owners.length > 0),
      ),
      organizationCredits,
      ships,
    };
    // Only the owner's preview or a valid share-token holder learns that
    // hidden Projects exist; anonymous readers get no count at all.
    const revealsHiddenCount =
      input.includeHiddenProjectCount ||
      publicProfileToken(builder, input.token) ||
      projects.some((project) =>
        hasActiveProjectShareToken(project, input.token),
      );
    return {
      status: "found",
      value: revealsHiddenCount
        ? {
            ...record,
            hiddenProjectCount: projects.length - visibleProjects.length,
          }
        : record,
    };
  } catch {
    return { status: "unavailable", cause: "aggregates" };
  }
}

export async function resolvePublicBuilderRecord(
  input: {
    readonly handle: string;
    readonly token?: string;
    readonly siteUrl: string;
    readonly mode: "identity" | "full";
    readonly readerUid?: string;
  },
  dependencies: PublicBuilderReadDependencies = DEFAULT_DEPENDENCIES,
): Promise<
  PublicReadResult<
    PublicBuilderIdentityProjection | PublicBuilderRecordProjection
  >
> {
  let builder: BuilderReadModel | null;
  try {
    builder = await dependencies.getBuilder(input.handle, {
      shareToken: input.token,
    });
  } catch {
    return { status: "unavailable", cause: "identity" };
  }
  if (!builder) {
    return { status: "not-found" };
  }
  const privacy = resolveBuilderPrivacy(builder.privacy);
  if (
    privacy === "private" ||
    (privacy === "link" && !publicProfileToken(builder, input.token))
  ) {
    return { status: "not-found" };
  }
  if (input.mode === "identity") {
    return { status: "found", value: identityProjection(builder, input) };
  }
  return fullBuilderRecordProjection(builder, input, dependencies);
}

/**
 * Build the exact public Profile composition for its authenticated owner while
 * keeping private Projects out of the projection.
 */
export async function resolveOwnerBuilderPreviewRecord(
  input: {
    readonly uid: string;
    readonly handle: string;
    readonly siteUrl: string;
  },
  dependencies: PublicBuilderReadDependencies = DEFAULT_DEPENDENCIES,
): Promise<PublicReadResult<PublicBuilderRecordProjection>> {
  let builder: BuilderReadModel | null;
  try {
    builder = await dependencies.getBuilder(input.handle, {
      includePrivate: true,
    });
  } catch {
    return { status: "unavailable", cause: "identity" };
  }
  if (!builder || builder.uid !== input.uid) {
    return { status: "not-found" };
  }
  return fullBuilderRecordProjection(
    builder,
    { ...input, includeHiddenProjectCount: true },
    dependencies,
  );
}

function canViewProject(
  builder: BuilderReadModel,
  project: Project,
  token?: string,
): boolean {
  const privacy = resolveBuilderPrivacy(builder.privacy);
  const projectPublic = project.privacy === "public";
  const projectToken = hasActiveProjectShareToken(project, token);
  if (privacy === "public") {
    return projectPublic || projectToken;
  }
  if (privacy === "link") {
    return (
      (Boolean(publicProfileToken(builder, token)) && projectPublic) ||
      projectToken
    );
  }
  return projectToken;
}

function projectGithubActivity(
  project: Project,
  stats: GitHubStats | null | undefined,
): PublicGitHubActivity | null {
  if (!project.githubRepoUrl || !stats) {
    return null;
  }
  const match = project.githubRepoUrl.match(/github\.com\/[^/]+\/([^/]+)/iu);
  const repoName = match?.[1]?.replace(/\.git$/u, "");
  if (!repoName) {
    return null;
  }
  return toPublicClientGithubActivity({
    commits:
      stats.recentCommits?.filter(
        (commit) => commit.repo.toLowerCase() === repoName.toLowerCase(),
      ) ?? [],
    releases:
      stats.releases?.filter(
        (release) => release.repo.toLowerCase() === repoName.toLowerCase(),
      ) ?? [],
    language:
      stats.topRepos?.find(
        (repo) => repo.name.toLowerCase() === repoName.toLowerCase(),
      )?.language ?? null,
  });
}

export async function resolvePublicProjectRecord(
  input: {
    readonly handle: string;
    readonly projectRef: string;
    readonly token?: string;
    readonly mode?: "identity" | "full";
  },
  dependencies: PublicBuilderReadDependencies = DEFAULT_DEPENDENCIES,
): Promise<PublicReadResult<PublicProjectRecordProjection>> {
  let builder: BuilderReadModel | null;
  let project: Project | null;
  try {
    builder = await dependencies.getBuilder(input.handle, {
      includePrivate: true,
    });
    if (!builder) {
      return { status: "not-found" };
    }
    project = await dependencies.getProject(builder.uid, input.projectRef);
  } catch {
    return { status: "unavailable", cause: "identity" };
  }
  if (
    !project ||
    !isProjectVisibleOnBuilderPage(project, builder.uid) ||
    !canViewProject(builder, project, input.token)
  ) {
    return { status: "not-found" };
  }

  const profileToken = publicProfileToken(builder, input.token);
  const projectToken = hasActiveProjectShareToken(project, input.token)
    ? input.token
    : undefined;
  const routeToken = profileToken ?? projectToken;
  const privacy = resolveBuilderPrivacy(builder.privacy);
  const builderHref =
    privacy === "public"
      ? `/b/${input.handle}`
      : profileToken
        ? `/b/${input.handle}?token=${encodeURIComponent(profileToken)}`
        : null;
  const base = {
    builder: toPublicClientBuilder(builder, { githubStats: undefined }),
    project: toPublicClientProject(project),
    builderHref,
    projectPath: project.slug || project.id,
    cacheScope: routeToken ? ("private" as const) : ("public" as const),
  };
  const tokenFields = routeToken ? { routeToken } : undefined;
  if (input.mode === "identity") {
    return {
      status: "found",
      value: {
        ...base,
        ...tokenFields,
        vouches: [],
        workEntries: [],
        gitHubActivity: null,
      },
    };
  }

  try {
    const [vouches, workEntries] = await Promise.all([
      dependencies.getVouches(builder.uid),
      dependencies.getProjectWork(builder.uid, {
        publicOnly: true,
        projectId: project.id,
        limit: 30,
      }),
    ]);
    const value: PublicProjectRecordProjection = {
      ...base,
      ...tokenFields,
      vouches: toPublicClientVouches(vouches),
      workEntries: toPublicClientWorkEntries(workEntries),
      gitHubActivity: projectGithubActivity(project, builder.githubStats),
    };
    return {
      status: "found",
      value,
    };
  } catch {
    return { status: "unavailable", cause: "aggregates" };
  }
}
