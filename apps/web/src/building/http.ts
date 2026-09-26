import "server-only";

import { z } from "zod";

import { BuildConflict, BuildForbidden, BuildInvalid } from "./store";

import { verifyBuilderSubject } from "@/lib/networkAuth";
import { enforceApiRateLimit } from "@/middleware/rateLimit";

export function buildJson<T>(data: T, status = 200): Response {
  return Response.json(data, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export async function readBuildBody<T>(
  request: Request,
  schema: z.ZodType<T>,
): Promise<T> {
  if (
    !request.headers
      .get("Content-Type")
      ?.toLowerCase()
      .startsWith("application/json")
  ) {
    throw new BuildInvalid("Send application/json");
  }
  const reader = request.body?.getReader();
  if (!reader) {throw new BuildInvalid("Request body is required");}
  const decoder = new TextDecoder();
  let bytes = 0;
  let text = "";
  try {
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) {break;}
      bytes += chunk.value.byteLength;
      if (bytes > 32_768) {
        await reader.cancel();
        throw new BuildInvalid("Request body exceeds 32 KiB");
      }
      text += decoder.decode(chunk.value, { stream: true });
    }
    text += decoder.decode();
    return schema.parse(JSON.parse(text));
  } catch (error) {
    if (error instanceof z.ZodError || error instanceof SyntaxError) {
      throw new BuildInvalid("Request does not match this operation");
    }
    throw error;
  } finally {
    reader.releaseLock();
  }
}

export async function authenticatedBuildRequest(
  request: Request,
  operation: (actorId: string) => Promise<Response>,
): Promise<Response> {
  const limit = await enforceApiRateLimit(request);
  if (!limit.allowed)
    {return limit.response ?? buildJson({ error: "Rate limit exceeded" }, 429);}
  const actor = await verifyBuilderSubject(request, { requireBuilder: true });
  if (!actor) {return buildJson({ error: "Sign in to continue" }, 401);}
  try {
    return await operation(actor.uid);
  } catch (error) {
    if (error instanceof BuildConflict)
      {return buildJson({ error: error.message }, 409);}
    if (error instanceof BuildForbidden)
      {return buildJson({ error: "This record is unavailable" }, 403);}
    if (error instanceof BuildInvalid || error instanceof z.ZodError) {
      return buildJson(
        {
          error:
            error instanceof BuildInvalid ? error.message : "Invalid record",
        },
        400,
      );
    }
    console.error(
      "[building] operation failed",
      error instanceof Error ? error.name : "UnknownError",
    );
    return buildJson(
      {
        error:
          "Unable to complete this operation. Your prior record is unchanged.",
      },
      503,
    );
  }
}
