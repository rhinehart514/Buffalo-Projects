import { hostedRequestError } from "@buffalo/core/hosted";
import type { ProjectReadRepository } from "@buffalo/core/sync";
import {
  projectResponseSchema,
  projectsResponseSchema,
  type Project,
} from "@buffalo/schema";

export interface HttpProjectReadRepositoryOptions {
  baseUrl: string;
  token?: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

const DEFAULT_HTTP_TIMEOUT_MS = 15_000;

function trimSlashes(value: string): string {
  return value.replace(/^\/+|\/+$/g, "");
}

function projectReadEndpoint(baseUrl: string, projectId?: string): string {
  const root = `${baseUrl.replace(/\/+$/g, "")}/api/builder/projects`;

  return projectId ? `${root}/${encodeURIComponent(projectId)}` : root;
}

/**
 * Authenticated Project reads shared by the published CLI and MCP adapters.
 * The response schemas are the adapter boundary: malformed or private-only
 * fields never become trusted Project data just because the server returned
 * them.
 */
export function createHttpProjectReadRepository(
  options: HttpProjectReadRepositoryOptions,
): ProjectReadRepository {
  const fetcher = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? DEFAULT_HTTP_TIMEOUT_MS;
  const headers = new Headers({ "content-type": "application/json" });
  if (options.token) headers.set("authorization", `Bearer ${options.token}`);

  return {
    async list(): Promise<Project[]> {
      const response = await fetcher(projectReadEndpoint(options.baseUrl), {
        method: "GET",
        headers,
        signal: AbortSignal.timeout(timeoutMs),
      });

      if (!response.ok) {
        throw hostedRequestError(response, "list your Buffalo projects");
      }

      return projectsResponseSchema.parse(await response.json()).projects;
    },

    async get(projectId): Promise<Project | null> {
      const response = await fetcher(
        projectReadEndpoint(options.baseUrl, trimSlashes(projectId)),
        {
          method: "GET",
          headers,
          signal: AbortSignal.timeout(timeoutMs),
        },
      );

      if (response.status === 404) {
        return null;
      }

      if (!response.ok) {
        throw hostedRequestError(response, "read this Buffalo project");
      }

      return projectResponseSchema.parse(await response.json()).project;
    },
  };
}
