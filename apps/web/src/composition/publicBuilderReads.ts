import { readPublicBuilder } from "@/builders/publicAdmission";
import {
  getBuilderByHandle,
  getProjectOwnerCredits,
  listPublicBuilders,
  type ProjectOwnerCredit,
} from "@/builders/service";
import { isListableBuilder } from "@/composition/publicBuilderDirectory";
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
import type { BuilderReadModel, GitHubStats } from "@/domain/builderContract";
import {
  resolveBuilderPrivacy,
  type BuilderPrivacy,
} from "@/domain/builderPrivacy";
import type { Project } from "@/domain/projectContract";
import { publicProfilesOpen } from "@/domain/publicProfiles";
import { filterGithubStatsToVisibleProjects } from "@/lib/publicGithubStats";
import type { PublicAsk } from "@/projectAsks/core";
import { listPublicAsksByProject } from "@/projectAsks/service";
import type { PublicEngagementCredit } from "@/projectEngagements/contracts";
import {
  listPartyCredits,
  listProfileCredits,
} from "@/projectEngagements/service";
import type { ImportState } from "@/projectImport/model";
import { readImportState } from "@/projectImport/store";
import {
  activeProfileShareToken,
  canReadPublicProjectPage,
} from "@/projects/publicAdmission";
import {
  visibleBuilderProjects,
  hasVisibleProjectScope,
} from "@/projects/publicBuilderScope";
import {
  getBuilderProjects,
  getProjectById,
  isProjectVisibleOnBuilderPage,
} from "@/projects/repository";
import type { ShownSkill, SkillReader } from "@/projects/skills";
import { shareSkillsRoom } from "@/projects/skills/readers";
import { skillsService } from "@/projects/skills/server";
import { hasActiveProjectShareToken } from "@/projects/visibility";
import { getPublicWorkLog, getWorkEntries } from "@/projects/workEntries";
import { getVouchesForBuilder } from "@/vouches/vouchService";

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
  /** Credits from other people on visible public Projects, rechecked the same way. */
  readonly personCredits: readonly PublicEngagementCredit[];
  /** What this builder is credited for on other builders' Projects. */
  readonly partyCredits: readonly PublicEngagementCredit[];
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
  getPartyCredits?: typeof listPartyCredits;
  /** The owner's Grid, which alone decides a Project's Stage. */
  getImportState?: (uid: string) => Promise<ImportState | null>;
  /** The owner's approved asks on the Projects named, which are public. */
  getAsks?: typeof listPublicAsksByProject;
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
  getPartyCredits: listPartyCredits,
  getImportState: (uid) => readImportState(uid),
  getAsks: listPublicAsksByProject,
};

/** Asks are additive: an outage drops them, never the page. */
async function readAsks(
  dependencies: PublicBuilderReadDependencies,
  ownerId: string,
  publicProjectIds: readonly string[],
): Promise<Awaited<ReturnType<typeof listPublicAsksByProject>>> {
  try {
    return (await dependencies.getAsks?.(ownerId, publicProjectIds)) ?? {};
  } catch (error) {
    console.error("[profile] asks unavailable", error);
    return {};
  }
}

/**
 * Asks belong to the Project's storage owner, who may be a co-owner's host
 * rather than the builder whose page this is. Each Project's asks are read
 * under its own owner, as credits are.
 */
async function readAsksOfProjects(
  dependencies: PublicBuilderReadDependencies,
  pageOwnerId: string,
  projects: readonly Pick<Project, "id" | "builderId" | "privacy">[],
): Promise<Record<string, PublicAsk[]>> {
  const byOwner = new Map<string, string[]>();
  for (const project of projects) {
    if (project.privacy !== "public") {
      continue;
    }
    const ownerId = project.builderId || pageOwnerId;
    byOwner.set(ownerId, [...(byOwner.get(ownerId) ?? []), project.id]);
  }
  const reads = await Promise.all(
    [...byOwner].map(([ownerId, ids]) => readAsks(dependencies, ownerId, ids)),
  );
  const merged: Record<string, PublicAsk[]> = {};
  for (const read of reads) {
    Object.assign(merged, read);
  }
  return merged;
}

/** The owner's Grid, or none: an outage drops Stages, never the page. */
async function readGrid(
  dependencies: PublicBuilderReadDependencies,
  uid: string,
): Promise<ImportState | null> {
  try {
    return (await dependencies.getImportState?.(uid)) ?? null;
  } catch (error) {
    console.error("[profile] grid unavailable", error);
    return null;
  }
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
  const token = activeProfileShareToken(builder, input.token);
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

async function projectAsks(
  dependencies: PublicBuilderReadDependencies,
  ownerId: string,
  project: Project,
): Promise<{ asks?: PublicAsk[] }> {
  if (project.privacy !== "public") {
    return {};
  }
  const asks = (await readAsksOfProjects(dependencies, ownerId, [project]))[
    project.id
  ];
  return asks ? { asks } : {};
}

function withAsks(
  projects: PublicProjectClient[],
  asks: Readonly<Record<string, PublicAsk[]>>,
): PublicProjectClient[] {
  return projects.map((project) => {
    const approved = asks[project.id];
    return approved ? { ...project, asks: approved } : project;
  });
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
    /** The owner's own page keeps what they hid, so they can show it again. */
    readonly includeHiddenVouches?: boolean;
  },
  dependencies: PublicBuilderReadDependencies,
): Promise<PublicReadResult<PublicBuilderRecordProjection>> {
  try {
    // Vouches are off the public record: only the owner's own editable page
    // reads them, so they can still show or hide each one.
    const ownerPage = input.includeHiddenVouches === true;
    const [projects, vouches] = await Promise.all([
      dependencies.getProjects(builder.uid),
      ownerPage
        ? dependencies.getVouches(builder.uid, { includeHidden: true })
        : Promise.resolve([]),
    ]);
    const visibleIds = new Set(
      visibleBuilderProjects(builder.uid, projects, input.token).map(
        (project) => project.id,
      ),
    );
    const visibleProjects = projects.filter((project) =>
      visibleIds.has(project.id),
    );
    const visibleVouches = vouches.filter((vouch) =>
      hasVisibleProjectScope(vouch.projectId, visibleIds),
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
    const readShownSkills = async () => {
      const roomMember =
        input.readerUid && dependencies.shareRoom
          ? await dependencies
              .shareRoom(builder.uid, input.readerUid)
              .catch(() => {
                console.error("[public-builder] room membership unavailable", {
                  builderId: builder.uid,
                });
                return false;
              })
          : false;
      const skillReader: SkillReader = {
        kind: "public",
        visibleProjectIds: new Set([...visibleIds, ...memberProjectIds]),
        community: memberProjectIds.size > 0 || roomMember,
      };
      return (
        (await dependencies
          .getShownSkills?.(builder.uid, skillReader)
          .catch(() => {
            console.error("[public-builder] optional evidence unavailable", {
              builderId: builder.uid,
            });
            return [];
          })) ?? []
      );
    };
    // Credits are additive: an outage drops them, never the profile.
    const readProjectCredits = async (): Promise<
      readonly PublicEngagementCredit[]
    > => {
      try {
        return await dependencies.getOrganizationCredits(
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
        return [];
      }
    };
    const readPartyCredits = async (): Promise<
      readonly PublicEngagementCredit[]
    > => {
      try {
        return (await dependencies.getPartyCredits?.(builder.uid)) ?? [];
      } catch (error) {
        console.error("[profile] credits as a party unavailable", error);
        return [];
      }
    };
    // Every read below needs only the Projects; each optional one absorbs its
    // own outage, so only the work read can fail the record.
    const [
      workEntries,
      readSkills,
      credits,
      projectCredits,
      partyCredits,
      grid,
      asks,
    ] = await Promise.all([
      dependencies.getPublicWork(builder.uid, {
        visibleProjectIds: visibleIds,
        limit: 50,
      }),
      readShownSkills(),
      Promise.all(
        visibleProjects
          .filter((project) => (project.coOwnerIds?.length ?? 0) > 0)
          .map(
            async (project) =>
              [
                project.id,
                publicOwnerCredits(
                  await dependencies
                    .getOwnerCredits(project, { pageOwnerUid: builder.uid })
                    .catch(() => {
                      console.error(
                        "[public-builder] optional evidence unavailable",
                        { builderId: builder.uid },
                      );
                      return [];
                    }),
                ),
              ] as const,
          ),
      ),
      readProjectCredits(),
      readPartyCredits(),
      readGrid(dependencies, builder.uid),
      readAsksOfProjects(dependencies, builder.uid, visibleProjects),
    ]);
    // A skill another person vouched for reads as shown, without their words,
    // everywhere but the owner's own page.
    const shownSkills = ownerPage
      ? readSkills
      : readSkills.map((skill) => ({
          ...skill,
          strength: "shown" as const,
          vouches: [],
        }));
    const identity = identityProjection(
      builder,
      input,
      filterGithubStatsToVisibleProjects(builder.githubStats, visibleProjects),
    );
    const record: PublicBuilderRecordProjection = {
      ...identity,
      cacheScope: input.readerUid ? "private" : identity.cacheScope,
      shownSkills,
      projects: withAsks(toPublicClientProjects(visibleProjects, grid), asks),
      vouches: toPublicClientVouches(visibleVouches),
      workEntries: toPublicClientWorkEntries(workEntries),
      ownerCreditsByProject: Object.fromEntries(
        credits.filter(([, owners]) => owners.length > 0),
      ),
      organizationCredits: projectCredits.filter(
        (credit) => credit.party.kind === "organization",
      ),
      personCredits: projectCredits.filter(
        (credit) => credit.party.kind === "builder",
      ),
      partyCredits,
    };
    // Only the owner's preview or a valid share-token holder learns that
    // hidden Projects exist; anonymous readers get no count at all.
    const revealsHiddenCount =
      input.includeHiddenProjectCount ||
      activeProfileShareToken(builder, input.token) ||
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
    builder = await readPublicBuilder(
      input.handle,
      input.token,
      dependencies.getBuilder,
    );
  } catch {
    return { status: "unavailable", cause: "identity" };
  }
  if (!builder) {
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
    /** For the owner's editable page only; a preview shows what visitors read. */
    readonly includeHiddenVouches?: boolean;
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
  if (!publicProfilesOpen()) {
    return { status: "not-found" };
  }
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
    !canReadPublicProjectPage(builder, project, input.token)
  ) {
    return { status: "not-found" };
  }

  const profileToken = activeProfileShareToken(builder, input.token);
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
  const [grid, asks] = await Promise.all([
    readGrid(dependencies, builder.uid),
    projectAsks(dependencies, builder.uid, project),
  ]);
  const base = {
    builder: toPublicClientBuilder(builder, { githubStats: undefined }),
    project: {
      ...toPublicClientProject(project, grid),
      ...asks,
    },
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
    const workEntries = await dependencies.getProjectWork(builder.uid, {
      publicOnly: true,
      projectId: project.id,
      limit: 30,
    });
    const value: PublicProjectRecordProjection = {
      ...base,
      ...tokenFields,
      // Vouches are off the public record.
      vouches: [],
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

export interface PublicProjectListing {
  readonly handle: string;
  readonly builderName: string;
  readonly project: PublicProjectClient;
}

/**
 * Every public Project on a listed builder's page, projected exactly as that
 * page draws it (Stage from the Grid, approved asks). Link-only and unlisted
 * profiles never appear, and nothing is served while profiles are closed.
 * A builder whose read fails is left out and counted in `unreadBuilders`, so
 * a reader knows the list is short rather than complete.
 */
export async function listPublicProjectRecords(
  listBuilders: () => Promise<BuilderReadModel[]> = listPublicBuilders,
  dependencies: PublicBuilderReadDependencies = DEFAULT_DEPENDENCIES,
): Promise<{
  readonly listings: PublicProjectListing[];
  readonly unreadBuilders: number;
}> {
  if (!publicProfilesOpen()) {
    return { listings: [], unreadBuilders: 0 };
  }
  const builders = (await listBuilders()).filter(isListableBuilder);
  const perBuilder = await Promise.all(
    builders.map(async (builder): Promise<PublicProjectListing[] | null> => {
      try {
        const projects = visibleBuilderProjects(
          builder.uid,
          await dependencies.getProjects(builder.uid),
        ).filter((project) => project.privacy === "public");
        if (projects.length === 0) {
          return [];
        }
        const [grid, asks] = await Promise.all([
          readGrid(dependencies, builder.uid),
          readAsksOfProjects(dependencies, builder.uid, projects),
        ]);
        return withAsks(toPublicClientProjects(projects, grid), asks).map(
          (project) => ({
            handle: builder.handle,
            builderName: builder.name,
            project,
          }),
        );
      } catch (error) {
        console.error("[public-projects] builder unavailable", {
          builderId: builder.uid,
          error,
        });
        return null;
      }
    }),
  );
  return {
    listings: perBuilder.flatMap((listings) => listings ?? []),
    unreadBuilders: perBuilder.filter((listings) => listings === null).length,
  };
}
