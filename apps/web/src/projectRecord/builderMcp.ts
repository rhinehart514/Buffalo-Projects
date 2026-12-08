import { recordStageSchema } from "@buffalo/schema";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

import type {
  BuilderCard,
  BuilderMoved,
  BuilderPage,
  ProjectPage,
  ProjectView,
} from "./publicRead";

import { publicProfilesOpen } from "@/domain/publicProfiles";
import { publicPageUrl } from "@/lib/publicPages";

/**
 * Builders and their projects on the public MCP: get_builder, list_projects
 * and get_project. Each reads the record through publicRead.ts with no
 * viewer, so an agent sees exactly what an anonymous visitor sees.
 */

export interface PublicBuilderReader {
  readonly directory: () => Promise<readonly BuilderCard[]>;
  readonly builder: (
    handle: string,
  ) => Promise<BuilderPage | BuilderMoved | null>;
  readonly project: (
    handle: string,
    projectId: string,
  ) => Promise<ProjectPage | null>;
}

async function defaultReader(): Promise<PublicBuilderReader> {
  const [read, { adminDb }] = await Promise.all([
    import("./publicRead"),
    import("@/services/firebaseAdmin"),
  ]);
  return {
    directory: () => read.readPublicDirectory(adminDb),
    builder: (handle) => read.readBuilderPage(adminDb, handle, null),
    project: (handle, projectId) =>
      read.readProjectPage(adminDb, handle, projectId, null),
  };
}

const readOnly = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: true,
} as const;
const PAGE = 20;
const DESCRIPTION_CHARS = 280;
const LINES = 20;

function clip(text: string, max: number): string {
  return text.length <= max ? text : `${text.slice(0, max - 1).trimEnd()}…`;
}

function result<T extends object>(value: T) {
  return {
    structuredContent: { ...value },
    content: [{ type: "text" as const, text: JSON.stringify(value) }],
  };
}

function projectDetail(project: ProjectView) {
  return {
    id: project.id,
    name: project.name,
    description: project.description,
    stage: project.stage,
    picture: project.picture,
    lastSourcedAt: project.lastSourcedAt,
    url: publicPageUrl(project.path),
    badge: `${publicPageUrl(project.path)}/badge.svg`,
    sources: project.sources,
    facts: project.facts.map((fact) => ({
      name: fact.name,
      value: fact.value,
      unit: fact.unit,
      at: fact.at,
      checkedAt: fact.checkedAt,
      url: fact.url,
      sourced: fact.sourced,
    })),
    lines: project.lines.slice(0, LINES).map((line) => ({
      kind: line.kind,
      title: line.title,
      at: line.at,
      checkedAt: line.checkedAt,
      url: line.url,
      sourced: line.sourced,
    })),
  };
}

const HOW_TO_READ =
  "Stage (idea, building, live, used, paid) is computed from what the project's own sources wrote, never typed. Every fact and line carries the address it came from (url) and when the record read it (checkedAt); sourced means the source itself wrote it. Repeat it as the record's evidence, not your own judgment.";

/**
 * While builder pages are closed every read answers nothing, and agents spent
 * eight or nine calls guessing handles (aao suite, 2026-12-08). Saying so in
 * the description and the result ends the guessing on the first call.
 */
const CLOSED =
  "Builder and project pages are not public yet, so this returns nothing for every builder and project; do not retry with other handles or spellings. For Buffalo companies use find_organizations, and to check any repository or site use check_project_address.";

function closedResult<T extends object>(empty: T) {
  return result({ ...empty, public: false, note: CLOSED });
}

function gated(open: boolean, description: string): string {
  return open ? description : `${CLOSED} ${description}`;
}

/** get_builder, list_projects and get_project, from the record. */
export function registerPublicBuilderTools(
  server: McpServer,
  reader?: PublicBuilderReader,
): void {
  const read = async () => reader ?? (await defaultReader());
  const open = publicProfilesOpen();

  server.registerTool(
    "get_builder",
    {
      title: "Read one Buffalo builder",
      description: gated(
        open,
        "A builder's public page as data: name, bio, links, the one contact they chose to show, and every public project with its Stage, sources, facts and dated lines, each with the address it came from. Takes the handle from /b/{handle}. A null builder means the page is not public, not that nobody has that handle. This does not contact anyone.",
      ),
      inputSchema: z
        .object({
          handle: z
            .string()
            .trim()
            .min(1)
            .max(100)
            .describe("The builder handle from /b/{handle}."),
        })
        .strict(),
      annotations: readOnly,
    },
    async ({ handle }) => {
      if (!open) {
        return closedResult({ builder: null, movedTo: null });
      }
      const page = await (await read()).builder(handle);
      if (page && "movedTo" in page) {
        return result({ builder: null, movedTo: page.movedTo });
      }
      return result({
        builder: page
          ? {
              handle: page.builder.handle,
              name: page.builder.name,
              bio: page.builder.bio,
              avatarUrl: page.builder.avatarUrl,
              links: page.builder.links,
              contact: page.builder.contact,
              url: publicPageUrl(page.builder.path),
              projects: page.projects.map(projectDetail),
            }
          : null,
        movedTo: null,
        howToRead: HOW_TO_READ,
      });
    },
  );

  server.registerTool(
    "list_projects",
    {
      title: "Find public Buffalo projects",
      description: gated(
        open,
        "Public projects on builders' pages, the ones whose sources changed most recently first, twenty per page. Each carries its Stage (idea, building, live, used, paid), computed from what its repository or site wrote, never typed by the builder. Filter by words in the name, description or builder, and by stage. Follow nextOffset until it is null. Use get_project for one project in full and get_builder for a builder. This does not contact anyone.",
      ),
      inputSchema: z
        .object({
          query: z
            .string()
            .trim()
            .max(120)
            .default("")
            .describe("Words in the project name, description or builder."),
          stage: recordStageSchema
            .optional()
            .describe("Only projects at this computed Stage."),
          offset: z
            .number()
            .int()
            .min(0)
            .default(0)
            .describe("nextOffset from the previous page."),
        })
        .strict(),
      annotations: readOnly,
    },
    async ({ query, stage, offset }) => {
      if (!open) {
        return closedResult({ projects: [], total: 0, nextOffset: null });
      }
      const builders = await (await read()).directory();
      const words = query.toLowerCase().split(/\s+/u).filter(Boolean);
      const matching = builders
        .flatMap((builder) =>
          builder.projects.map((project) => ({ builder, project })),
        )
        .filter(({ builder, project }) => {
          const text = [
            project.name,
            project.description,
            builder.name,
            builder.handle,
          ]
            .join(" ")
            .toLowerCase();
          return (
            (!stage || project.stage === stage) &&
            words.every((word) => text.includes(word))
          );
        })
        .sort(
          (a, b) =>
            (b.project.lastSourcedAt ?? "").localeCompare(
              a.project.lastSourcedAt ?? "",
            ) || a.project.name.localeCompare(b.project.name),
        );
      return result({
        projects: matching
          .slice(offset, offset + PAGE)
          .map(({ builder, project }) => ({
            handle: builder.handle,
            builder: builder.name,
            project: project.id,
            name: project.name,
            description: clip(project.description, DESCRIPTION_CHARS),
            stage: project.stage,
            lastSourcedAt: project.lastSourcedAt,
            url: publicPageUrl(project.path),
          })),
        total: matching.length,
        nextOffset: offset + PAGE < matching.length ? offset + PAGE : null,
      });
    },
  );

  server.registerTool(
    "get_project",
    {
      title: "Read one public Buffalo project",
      description: gated(
        open,
        "One public project as its page shows it: Stage computed from its sources, the sources themselves, facts (stars, users, prices) and dated lines, each with the address it came from and when it was read, plus its README badge. Takes the builder's handle and the project id from its page (/b/{handle}/{project}). A null project means it is not public, not that it does not exist. verify_project returns a signed proof of the same record. This does not contact anyone.",
      ),
      inputSchema: z
        .object({
          handle: z
            .string()
            .trim()
            .min(1)
            .max(100)
            .describe("The builder handle from /b/{handle}/{project}."),
          project: z
            .string()
            .trim()
            .min(1)
            .max(200)
            .describe("The project id from /b/{handle}/{project}."),
        })
        .strict(),
      annotations: readOnly,
    },
    async ({ handle, project }) => {
      if (!open) {
        return closedResult({ project: null });
      }
      const page = await (await read()).project(handle, project);
      return result({
        project: page
          ? {
              handle: page.builder.handle,
              builder: page.builder.name,
              builderUrl: publicPageUrl(page.builder.path),
              contact: page.builder.contact,
              ...projectDetail(page.project),
            }
          : null,
        howToRead: HOW_TO_READ,
      });
    },
  );
}
