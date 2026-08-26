import {
  hostedRequestError,
  type ProjectMarkdownSyncRepository,
  type ProjectReadRepository,
  type ProjectRemoteSnapshot,
} from "@buffalo/core";
import { projectSchema, type Project } from "@buffalo/schema";

export interface HttpProjectSyncRepositoryOptions {
  baseUrl: string;
  projectId: string;
  token?: string;
  fetchImpl?: typeof fetch;
}

export interface HttpProjectReadRepositoryOptions {
  baseUrl: string;
  token?: string;
  fetchImpl?: typeof fetch;
}

type HostedProjectWire = Record<string, unknown>;

interface HostedProjectListResponse {
  projects?: HostedProjectWire[];
}

interface HostedProjectResponse {
  project?: HostedProjectWire | null;
}

function trimSlashes(value: string): string {
  return value.replace(/^\/+|\/+$/g, "");
}

function projectSyncEndpoint(baseUrl: string, projectId: string): string {
  return `${baseUrl.replace(/\/+$/g, "")}/api/buffalo/projects/${encodeURIComponent(
    projectId,
  )}/project-md`;
}

function projectReadEndpoint(baseUrl: string, projectId?: string): string {
  const root = `${baseUrl.replace(/\/+$/g, "")}/api/builder/projects`;

  return projectId ? `${root}/${encodeURIComponent(projectId)}` : root;
}

function snapshotFromJson(data: HostedProjectWire): ProjectRemoteSnapshot {
  const markdown = data["markdown"];
  const hash = data["hash"];

  if (typeof markdown !== "string" || typeof hash !== "string") {
    throw new Error("Hosted sync response did not include markdown and hash.");
  }

  return {
    markdown,
    hash,
    url: typeof data["url"] === "string" ? data["url"] : undefined,
    updatedAt:
      typeof data["updatedAt"] === "string" ? data["updatedAt"] : undefined,
  };
}

// Firestore serializes empty project fields as null, while the shared project
// schema models absent fields as optional. Normalize only the top level wire
// object before parsing the hosted response.
function normalizeProjectWire(project: HostedProjectWire): HostedProjectWire {
  return Object.fromEntries(
    Object.entries(project).map(([key, value]) => [
      key,
      value === null ? undefined : value,
    ]),
  );
}

export function createHttpProjectSyncRepository(
  options: HttpProjectSyncRepositoryOptions,
): ProjectMarkdownSyncRepository {
  const fetcher = options.fetchImpl ?? fetch;
  const endpoint = projectSyncEndpoint(
    options.baseUrl,
    trimSlashes(options.projectId),
  );
  const headers = {
    "content-type": "application/json",
    ...(options.token ? { authorization: `Bearer ${options.token}` } : {}),
  };

  return {
    async read() {
      const response = await fetcher(endpoint, {
        method: "GET",
        headers,
      });

      if (response.status === 404) {
        return null;
      }

      if (!response.ok) {
        throw hostedRequestError(response, "read the hosted project markdown");
      }

      const data: HostedProjectWire = await response.json();
      return snapshotFromJson(data);
    },

    async write(markdown, writeOptions = {}) {
      const response = await fetcher(endpoint, {
        method: "PUT",
        headers,
        body: JSON.stringify({
          markdown,
          force: writeOptions.force === true,
          lastPulledHash: writeOptions.lastPulledHash ?? null,
        }),
      });

      if (!response.ok) {
        const body = await response.text().catch(() => "");
        throw hostedRequestError(
          response,
          "write the hosted project markdown",
          body || undefined,
        );
      }

      const data: HostedProjectWire = await response.json();
      return snapshotFromJson(data);
    },
  };
}

export function createHttpProjectReadRepository(
  options: HttpProjectReadRepositoryOptions,
): ProjectReadRepository {
  const fetcher = options.fetchImpl ?? fetch;
  const headers = {
    "content-type": "application/json",
    ...(options.token ? { authorization: `Bearer ${options.token}` } : {}),
  };

  return {
    async list(): Promise<Project[]> {
      const response = await fetcher(projectReadEndpoint(options.baseUrl), {
        method: "GET",
        headers,
      });

      if (!response.ok) {
        throw hostedRequestError(response, "list your Buffalo projects");
      }

      const data: HostedProjectListResponse = await response.json();
      return (data.projects ?? []).map((project) =>
        projectSchema.parse(normalizeProjectWire(project)),
      );
    },

    async get(projectId): Promise<Project | null> {
      const response = await fetcher(
        projectReadEndpoint(options.baseUrl, trimSlashes(projectId)),
        {
          method: "GET",
          headers,
        },
      );

      if (response.status === 404) {
        return null;
      }

      if (!response.ok) {
        throw hostedRequestError(response, "read this Buffalo project");
      }

      const data: HostedProjectResponse = await response.json();

      return data.project
        ? projectSchema.parse(normalizeProjectWire(data.project))
        : null;
    },
  };
}
