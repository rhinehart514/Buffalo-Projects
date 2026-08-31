import { createHash } from "node:crypto";
import { hostedRequestError } from "@buffalo/core";
import { z } from "zod";

import { hostedReadConfig, maybeHostedReadConfig } from "./hosted.js";
import { localDateString } from "./format.js";
import {
  matchPacketInputSchema,
  matchTargetsInputSchema,
  saveWorkInputSchema,
  submitMatchesInputSchema,
  hostedReadInputSchema,
} from "./schemas.js";

export function stableWorkOperationId(
  input: z.infer<typeof saveWorkInputSchema>,
) {
  if (input.operationId?.trim()) {
    return input.operationId.trim();
  }
  const day = localDateString();
  const stable = [
    "mcp",
    day,
    input.projectId ?? "unlinked",
    input.title.trim(),
    input.note?.trim() ?? "",
    input.sourceUrl ?? "",
  ].join("\n");
  return `mcp:${createHash("sha256").update(stable).digest("hex").slice(0, 24)}`;
}

export function sourceBucket(source: string | undefined): string {
  if (source === "github_commit" || source === "github_release") {
    return "github";
  }
  if (source === "mcp" || source === "cli" || source === "agent") {
    return source;
  }
  return "manual";
}

function entryDate(value: unknown): Date | null {
  if (value instanceof Date) {
    return value;
  }
  if (typeof value === "string") {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  if (value && typeof value === "object" && "seconds" in value) {
    const seconds = Number((value as { seconds?: unknown }).seconds);
    return Number.isFinite(seconds) ? new Date(seconds * 1000) : null;
  }
  return null;
}

export function summarizeVelocity(
  entries: Array<Record<string, unknown>>,
  days: number,
) {
  const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
  const recent = entries.filter((entry) => {
    const date =
      entryDate(entry["occurredAt"]) ?? entryDate(entry["createdAt"]);
    return date ? date.getTime() >= cutoff : true;
  });
  const bySource: Record<string, number> = {
    github: 0,
    mcp: 0,
    cli: 0,
    agent: 0,
    manual: 0,
  };
  const byDay: Record<string, number> = {};
  for (const entry of recent) {
    const bucket = sourceBucket(String(entry["source"] ?? "manual"));
    bySource[bucket] = (bySource[bucket] ?? 0) + 1;
    const date =
      typeof entry["dateKey"] === "string"
        ? entry["dateKey"]
        : (entryDate(entry["occurredAt"]) ?? entryDate(entry["createdAt"]))
            ?.toISOString()
            .slice(0, 10);
    if (date) {
      byDay[date] = (byDay[date] ?? 0) + 1;
    }
  }
  const activeDays = Object.keys(byDay).length;
  return {
    days,
    totalEntries: recent.length,
    activeDays,
    averagePerActiveDay: activeDays
      ? Number((recent.length / activeDays).toFixed(2))
      : 0,
    bySource,
    byDay,
    latest: recent.slice(0, 5).map((entry) => ({
      id: entry["id"],
      title: entry["title"],
      source: entry["source"],
      projectId: entry["projectId"],
      visibility: entry["visibility"],
      dateKey: entry["dateKey"],
    })),
  };
}

/**
 * Best-effort builder identity for the velocity result (and its rendered
 * profile card). Reads the authenticated builder + vouch list from the
 * hosted API; on any failure returns null and the velocity summary ships
 * without identity. Only fields that actually exist are included — the
 * profile card renders missing fields as nothing.
 */
export async function fetchVelocityBuilder(
  input: z.infer<typeof hostedReadInputSchema>,
) {
  const config = maybeHostedReadConfig(input);
  if (!config) {
    return null;
  }
  const host = config.baseUrl.replace(/\/+$/g, "");
  const headers = { authorization: `Bearer ${config.token}` };
  try {
    const [meResponse, vouchesResponse] = await Promise.all([
      fetch(`${host}/api/builder/me`, { headers }),
      fetch(`${host}/api/builder/vouches`, { headers }),
    ]);
    if (!meResponse.ok) {
      return null;
    }
    const me = (await meResponse.json()) as {
      builder?: {
        name?: unknown;
        handle?: unknown;
        oneLiner?: unknown;
      } | null;
    };
    if (!me.builder) {
      return null;
    }
    const text = (value: unknown) =>
      typeof value === "string" && value.trim() ? value.trim() : undefined;
    const name = text(me.builder.name);
    const handle = text(me.builder.handle);
    const headline = text(me.builder.oneLiner);
    let vouchCount: number | undefined;
    if (vouchesResponse.ok) {
      const data = (await vouchesResponse.json()) as { vouches?: unknown };
      if (Array.isArray(data.vouches)) {
        vouchCount = data.vouches.length;
      }
    }
    if (!name && !handle && !headline && vouchCount === undefined) {
      return null;
    }
    const builder: {
      name?: string;
      handle?: string;
      headline?: string;
      profileUrl?: string;
      vouchCount?: number;
    } = {};
    if (name) {
      builder.name = name;
    }
    if (handle) {
      builder.handle = handle;
      builder.profileUrl = `${host}/b/${handle}`;
    }
    if (headline) {
      builder.headline = headline;
    }
    if (vouchCount !== undefined) {
      builder.vouchCount = vouchCount;
    }
    return builder;
  } catch {
    return null;
  }
}

/**
 * GET the hosted /api/opportunities endpoint for the connected builder. When authed
 * with a Bearer token the route derives the match context from the builder's
 * own record and returns ranked Buffalo targets (events, grants, programs); it
 * also accepts optional tags/stage/geography/limit overrides. Shared by
 * buffalo.match_opportunities and its deprecated buffalo.match_targets alias
 * so the canonical verb and the alias never drift on how opportunities are read.
 */
export async function fetchTargets(
  input: z.infer<typeof matchTargetsInputSchema>,
) {
  const { baseUrl, token } = hostedReadConfig(input);
  const params = new URLSearchParams();
  if (input.tags) {
    params.set("tags", input.tags);
  }
  if (input.stage) {
    params.set("stage", input.stage);
  }
  if (input.geography) {
    params.set("geography", input.geography);
  }
  if (input.limit !== undefined) {
    params.set("limit", String(input.limit));
  }
  const query = params.toString();
  const response = await fetch(
    `${baseUrl.replace(/\/+$/g, "")}/api/opportunities${query ? `?${query}` : ""}`,
    { headers: { authorization: `Bearer ${token}` } },
  );
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw hostedRequestError(
      response,
      "match Buffalo targets for your record",
      detail || undefined,
    );
  }
  const data = (await response.json()) as {
    matches?: Array<Record<string, unknown>>;
  };
  return Array.isArray(data.matches) ? data.matches : [];
}

/**
 * GET the rich agent-reasoning packet (`/api/opportunities?view=agent`): the
 * builder's record signal (tags, stage, recent shipped work) + the LIVE Buffalo
 * corpus, each row carrying freshness (lastVerified, effective status) and the
 * why-axes (domain / stage / geography / timing). This is what lets the
 * builder's OWN agent reason about fit richly and self-explainingly, instead of
 * leaning on the in-app keyword fallback.
 */
export async function fetchAgentMatchPacket(
  input: z.infer<typeof matchPacketInputSchema>,
) {
  const { baseUrl, token } = hostedReadConfig(input);
  const params = new URLSearchParams({ view: "agent" });
  if (input.limit !== undefined) {
    params.set("limit", String(input.limit));
  }
  const response = await fetch(
    `${baseUrl.replace(/\/+$/g, "")}/api/opportunities?${params.toString()}`,
    { headers: { authorization: `Bearer ${token}` } },
  );
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw hostedRequestError(
      response,
      "read the Buffalo matching packet for your record",
      detail || undefined,
    );
  }
  return (await response.json()) as {
    record?: unknown;
    targets?: unknown[];
    instruction?: string;
    honesty?: string[];
  };
}

/**
 * POST the agent's reasoned matches back (`/api/opportunities`). The server validates
 * each against the verified-open corpus (a fabricated or closed opportunityId
 * is rejected) and returns normalized agent-sourced `Match` records directly.
 * Stateless + idempotent — nothing is persisted; the agent's reasoning is
 * honestly attributed as agent-sourced.
 */
export async function submitAgentMatches(
  input: z.infer<typeof submitMatchesInputSchema>,
) {
  const { baseUrl, token } = hostedReadConfig(input);
  const response = await fetch(
    `${baseUrl.replace(/\/+$/g, "")}/api/opportunities`,
    {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ assessments: input.assessments }),
    },
  );
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw hostedRequestError(
      response,
      "submit your reasoned Buffalo matches",
      detail || undefined,
    );
  }
  return (await response.json()) as {
    matches?: Array<Record<string, unknown>>;
    rejected?: Array<{ opportunityId: string; reason: string }>;
  };
}
