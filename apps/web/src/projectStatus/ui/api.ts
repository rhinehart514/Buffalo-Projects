import { z } from "zod";

import { getIdToken } from "@/lib/getIdToken";
import {
  projectStatusSchema,
  teamStatusSchema,
  type ProjectStatus,
  type TeamStatus,
} from "@/projectStatus/contracts";

export type StatusRead<T> =
  | { readonly kind: "ready"; readonly value: T }
  | { readonly kind: "missing" }
  | { readonly kind: "error"; readonly message: string };

const NETWORK_FAILURE = "Could not reach Buffalo Projects. Try again.";
const errorBodySchema = z.object({ error: z.string() });

async function readJson<T>(
  path: string,
  schema: z.ZodType<T>,
): Promise<StatusRead<T>> {
  try {
    const token = await getIdToken();
    if (!token) {
      return { kind: "error", message: "Sign in to see status." };
    }
    const response = await fetch(path, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    if (response.status === 404) {
      return { kind: "missing" };
    }
    if (!response.ok) {
      const body = errorBodySchema.safeParse(
        await response.json().catch(() => null),
      );
      return {
        kind: "error",
        message: body.success ? body.data.error : "Could not load status.",
      };
    }
    const parsed = schema.safeParse(await response.json());
    return parsed.success
      ? { kind: "ready", value: parsed.data }
      : {
          kind: "error",
          message: "Status came back in a form this page cannot read.",
        };
  } catch {
    return { kind: "error", message: NETWORK_FAILURE };
  }
}

const projectStatusBodySchema = z.object({ status: projectStatusSchema });

export async function readProjectStatus(
  projectId: string,
): Promise<StatusRead<ProjectStatus>> {
  const result = await readJson(
    `/api/projects/${encodeURIComponent(projectId)}/status`,
    projectStatusBodySchema,
  );
  return result.kind === "ready"
    ? { kind: "ready", value: result.value.status }
    : result;
}

export function readTeamStatus(): Promise<StatusRead<TeamStatus>> {
  return readJson("/api/projects/status", teamStatusSchema);
}
