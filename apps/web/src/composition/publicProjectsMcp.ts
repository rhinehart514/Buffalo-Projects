import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

import {
  listPublicProjectRecords,
  resolvePublicProjectRecord,
  type PublicProjectListing,
} from "@/composition/publicBuilderReads";
import type {
  PublicProjectClient,
  PublicWorkEntryClient,
} from "@/composition/publicBuilderTypes";
import { PRODUCT_STAGES } from "@/projectImport/productState";

/** One Project as an anonymous visitor reads it on /b/{handle}/{project}. */
export type PublicProjectRead =
  | {
      readonly status: "found";
      readonly builderName: string;
      readonly project: PublicProjectClient;
      readonly workEntries: readonly PublicWorkEntryClient[];
    }
  | { readonly status: "not-found" | "unavailable" };

export interface PublicProjectReader {
  readonly listProjects: () => Promise<{
    readonly listings: readonly PublicProjectListing[];
    readonly unreadBuilders: number;
  }>;
  readonly getProject: (
    handle: string,
    project: string,
  ) => Promise<PublicProjectRead>;
}

const defaultReader: PublicProjectReader = {
  listProjects: () => listPublicProjectRecords(),
  // No share token: only what any visitor may read.
  getProject: async (handle, project) => {
    const read = await resolvePublicProjectRecord({
      handle,
      projectRef: project,
      mode: "full",
    });
    return read.status === "found"
      ? {
          status: "found",
          builderName: read.value.builder.name,
          project: read.value.project,
          workEntries: read.value.workEntries,
        }
      : { status: read.status };
  },
};

const readOnly = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: true,
} as const;
const PAGE = 20;
const DESCRIPTION_CHARS = 280;
const UPDATES = 10;

function clip(text: string, max: number): string {
  return text.length <= max ? text : `${text.slice(0, max - 1).trimEnd()}…`;
}

/** What an agent needs to judge a Project at a glance, short enough that a page of twenty fits in one call. */
function projectCard(
  handle: string,
  builder: string,
  project: PublicProjectClient,
) {
  const path = project.slug || project.id;
  return {
    handle,
    builder,
    project: path,
    title: project.title,
    description: clip(project.description, DESCRIPTION_CHARS),
    stage: project.stage ?? null,
    stageWords: project.stageWords ?? null,
    quiet: project.stageQuiet ?? false,
    lastActiveAt: project.lastActiveAt ?? null,
    site: project.projectUrl
      ? {
          url: project.projectUrl,
          status: project.projectUrlStatus ?? "unknown",
        }
      : null,
    repository: project.githubRepoUrl ?? null,
    openAsks: (project.asks ?? [])
      .filter((ask) => ask.status === "open")
      .map((ask) => ({ id: ask.id, kind: ask.kind, title: ask.title })),
    url: `https://buffaloprojects.com/b/${encodeURIComponent(handle)}/${encodeURIComponent(path)}`,
  };
}

function matches(listing: PublicProjectListing, words: readonly string[]) {
  const text = [
    listing.project.title,
    listing.project.description,
    listing.builderName,
    ...(listing.project.primarySkills ?? []),
  ]
    .join(" ")
    .toLowerCase();
  return words.every((word) => text.includes(word));
}

/** Public Projects exactly as their pages show them, behind the same profile gate. */
export function registerPublicProjectTools(
  server: McpServer,
  reader: PublicProjectReader = defaultReader,
): void {
  server.registerTool(
    "list_projects",
    {
      title: "Find public Buffalo projects",
      description:
        "Public Projects on builders' pages, most recently active first, twenty per page. Each carries its Stage (idea, building, live, used, paid), computed from evidence such as commits, a live site and connected revenue, never typed by the builder; quiet means nothing moved in 30 days. Also its site and its owner's open asks. Filter by words in the title, description, builder or skills, and by stage. Follow nextOffset until it is null. unreadBuilders counts builders whose projects could not be read this time, so the list may be short. Use get_project for one Project in full. This does not contact anyone.",
      inputSchema: z
        .object({
          query: z.string().trim().max(120).default(""),
          stage: z.enum(PRODUCT_STAGES).optional(),
          offset: z.number().int().min(0).default(0),
        })
        .strict(),
      annotations: readOnly,
    },
    async ({ query, stage, offset }) => {
      const { listings, unreadBuilders } = await reader.listProjects();
      const words = query.toLowerCase().split(/\s+/u).filter(Boolean);
      const matching = listings
        .filter(
          (listing) =>
            (!stage || listing.project.stage === stage) &&
            matches(listing, words),
        )
        .sort(
          (left, right) =>
            (right.project.lastActiveAt ?? "").localeCompare(
              left.project.lastActiveAt ?? "",
            ) || left.project.title.localeCompare(right.project.title),
        );
      const result = {
        projects: matching
          .slice(offset, offset + PAGE)
          .map(({ handle, builderName, project }) =>
            projectCard(handle, builderName, project),
          ),
        total: matching.length,
        nextOffset: offset + PAGE < matching.length ? offset + PAGE : null,
        unreadBuilders,
      };
      return {
        structuredContent: result,
        content: [{ type: "text", text: JSON.stringify(result) }],
      };
    },
  );
  server.registerTool(
    "get_project",
    {
      title: "Read one public Buffalo project",
      description:
        "One public Project as its page shows it: Stage computed from evidence, its site, the builder's own proof lines, every approved ask with how it ended, and the latest public updates with their dates. Takes the builder's handle and the project's address segment from its page (/b/{handle}/{project}). A null project means it is not public, not that it does not exist. Credits are in list_project_credits. This does not contact anyone.",
      inputSchema: z
        .object({
          handle: z.string().trim().min(1).max(100),
          project: z.string().trim().min(1).max(200),
        })
        .strict(),
      annotations: readOnly,
    },
    async ({ handle, project }) => {
      const read = await reader.getProject(handle, project);
      if (read.status === "unavailable") {
        throw new Error("The project record is unavailable; try again.");
      }
      const result = {
        project:
          read.status === "found"
            ? {
                ...projectCard(handle, read.builderName, read.project),
                proofLines: read.project.proofStatements ?? [],
                skills: read.project.primarySkills ?? [],
                asks: (read.project.asks ?? []).map((ask) => ({
                  id: ask.id,
                  kind: ask.kind,
                  title: ask.title,
                  text: ask.text,
                  status: ask.status,
                  expiresOn: ask.expiresOn,
                  url: ask.url,
                })),
                updates: read.workEntries.slice(0, UPDATES).map((entry) => ({
                  title: entry.title,
                  source: entry.source,
                  occurredAt: entry.occurredAt,
                })),
              }
            : null,
      };
      return {
        structuredContent: result,
        content: [{ type: "text", text: JSON.stringify(result) }],
      };
    },
  );
}
