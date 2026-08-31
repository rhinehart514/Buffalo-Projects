import {
  hostedRequestError,
  type ProjectMarkdownSyncRepository,
  type ProjectRemoteSnapshot,
} from "@buffalo/core";
export {
  createHttpProjectReadRepository,
  type HttpProjectReadRepositoryOptions,
} from "@buffalo/project-client";

export interface HttpProjectSyncRepositoryOptions {
  baseUrl: string;
  projectId: string;
  token?: string;
  fetchImpl?: typeof fetch;
}

type HostedProjectWire = Record<string, unknown>;

function trimSlashes(value: string): string {
  return value.replace(/^\/+|\/+$/g, "");
}

function projectSyncEndpoint(baseUrl: string, projectId: string): string {
  return `${baseUrl.replace(/\/+$/g, "")}/api/buffalo/projects/${encodeURIComponent(
    projectId,
  )}/project-md`;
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
