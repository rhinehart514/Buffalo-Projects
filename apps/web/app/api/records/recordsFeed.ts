import type { z } from "zod";

import { CACHE_CONTROL } from "@/lib/http/cache";
import { jsonResponse } from "@/lib/http/response";
import { logFeedRead } from "@/ops/mcpUsage";
import { enforce, ipIdentifier } from "@/services/http/rateLimit";

/** What the three /api/records routes share: one MCP tool each, over HTTP. */

export function recordsError(error: string, status: number) {
  return jsonResponse(
    { error },
    { status, headers: { "Cache-Control": CACHE_CONTROL.noStore } },
  );
}

const NUMBERS = new Set(["limit", "sinceYear"]);

function typed(name: string, value: string): string | number | boolean {
  if (NUMBERS.has(name)) {
    return value.trim() === "" ? Number.NaN : Number(value);
  }
  return name === "forArtists" && (value === "true" || value === "false")
    ? value === "true"
    : value;
}

/**
 * The query string as the tool's input, by the tool's own names. `via` only
 * says where the link was handed out, for the usage count.
 */
function readInput<Schema extends z.ZodObject>(
  params: URLSearchParams,
  schema: Schema,
): { ok: true; input: z.output<Schema> } | { ok: false; error: string } {
  const unknown = [...params.keys()].find(
    (key) => key !== "via" && !Object.hasOwn(schema.shape, key),
  );
  if (unknown) {
    return { ok: false, error: `Unknown parameter: ${unknown}` };
  }
  const parsed = schema.safeParse(
    Object.fromEntries(
      [...params]
        .filter(([name]) => name !== "via")
        .map(([name, value]) => [name, typed(name, value)]),
    ),
  );
  if (parsed.success) {
    return { ok: true, input: parsed.data };
  }
  const issue = parsed.error.issues[0];
  const where = issue?.path.join(".");
  return {
    ok: false,
    error: issue && where ? `${where}: ${issue.message}` : "Invalid query",
  };
}

/**
 * Answers one records route. `answered` says how much of the source replied:
 * a part missing is never cached, and none at all is a 503 with the reason.
 */
export async function recordsFeed<Schema extends z.ZodObject, Records>(
  request: Request,
  {
    path,
    schema,
    read,
    answered,
  }: {
    path: string;
    schema: Schema;
    read: (input: z.output<Schema>) => Promise<Records | null> | Records | null;
    answered: (records: Records) => "all" | "some" | "none";
  },
): Promise<Response> {
  logFeedRead(request, path);
  const query = readInput(new URL(request.url).searchParams, schema);
  if (!query.ok) {
    return recordsError(query.error, 400);
  }
  const limited = await enforce("api.public-records", ipIdentifier(request));
  if (limited) {
    return limited;
  }
  const records = await Promise.resolve()
    .then(() => read(query.input))
    .catch(() => null);
  if (!records) {
    return recordsError("These records are temporarily unavailable", 503);
  }
  const reach = answered(records);
  return jsonResponse(records, {
    status: reach === "none" ? 503 : 200,
    headers: {
      "Cache-Control":
        reach === "all"
          ? "public, max-age=30, s-maxage=300, must-revalidate"
          : CACHE_CONTROL.noStore,
      Vary: "Accept",
    },
  });
}
