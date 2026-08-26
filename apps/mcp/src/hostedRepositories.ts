import {
  hostedRequestError,
  type ProjectReadRepository,
} from "@buffalo/core";
import { projectSchema, type Project } from "@buffalo/schema";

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

function projectReadEndpoint(baseUrl: string, projectId?: string): string {
  const root = `${baseUrl.replace(/\/+$/g, "")}/api/builder/projects`;

  return projectId ? `${root}/${encodeURIComponent(projectId)}` : root;
}

function normalizeProjectWire(project: HostedProjectWire): HostedProjectWire {
  return Object.fromEntries(
    Object.entries(project).map(([key, value]) => [
      key,
      value === null ? undefined : value,
    ]),
  );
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
