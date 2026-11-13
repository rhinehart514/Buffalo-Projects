import { z } from "zod";

import { projectBriefSchema } from "../briefContract";

import { authenticatedFetch } from "@/lib/http/clientFetch";

// The browser reads the same brief an agent reads at session start, so the
// owner and their agents look at one Project model, one ranked order.

export type ProjectBriefView = z.infer<typeof projectBriefSchema>;

const errorBodySchema = z.object({ error: z.string() });

export type BriefRead =
  | { readonly kind: "ready"; readonly brief: ProjectBriefView }
  | { readonly kind: "disabled" }
  | { readonly kind: "error"; readonly message: string };

const NETWORK_FAILURE = "Could not reach Buffalo Projects. Try again.";

async function authorizedFetch(
  path: string,
  init?: RequestInit,
): Promise<Response | null> {
  return authenticatedFetch(path, init);
}

async function errorMessage(
  response: Response,
  fallback: string,
): Promise<string> {
  const body = errorBodySchema.safeParse(
    await response.json().catch(() => null),
  );
  return body.success ? body.data.error : fallback;
}

function projectQuery(reference: {
  ownerId?: string;
  projectId: string;
}): string {
  const params = new URLSearchParams({ projectId: reference.projectId });
  if (reference.ownerId) {
    params.set("ownerId", reference.ownerId);
  }
  return params.toString();
}

/** A 403 that names the allowlist means this viewer has no Goals view at all. */
export async function readProjectBrief(projectId: string): Promise<BriefRead> {
  try {
    const response = await authorizedFetch(
      `/api/project-model/brief?${projectQuery({ projectId })}`,
    );
    if (!response) {
      return { kind: "disabled" };
    }
    if (!response.ok) {
      const message = await errorMessage(response, "Could not load goals.");
      if (response.status === 401 || response.status === 404) {
        return { kind: "disabled" };
      }
      if (response.status === 403) {
        return message.includes("Project model is not enabled")
          ? { kind: "disabled" }
          : { kind: "error", message };
      }
      return { kind: "error", message };
    }
    const parsed = projectBriefSchema.safeParse(await response.json());
    return parsed.success
      ? { kind: "ready", brief: parsed.data }
      : {
          kind: "error",
          message: "Goals came back in a form this page cannot read.",
        };
  } catch {
    return { kind: "error", message: NETWORK_FAILURE };
  }
}
