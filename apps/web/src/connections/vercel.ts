// Reads how a project is shipping from Vercel with the owner's access token
// and turns it into Results. Pure: `fetchImpl` is injected, nothing is stored.

import type { ConnectionMapping, ProjectCheck } from "@buffalo/schema";
import { z } from "zod";

import { getJson, ProviderError, type ProviderFetch } from "./providerHttp";

const API = "https://api.vercel.com";
const DAY_MS = 86_400_000;

const deploymentSchema = z.object({
  state: z.string().optional(),
  readyState: z.string().optional(),
  created: z.number().optional(),
  createdAt: z.number().optional(),
  target: z.string().nullish(),
});
type Deployment = z.infer<typeof deploymentSchema>;

const deploymentsSchema = z.object({ deployments: z.array(deploymentSchema) });

const remoteProjectSchema = z.object({
  id: z.string(),
  name: z.string(),
  link: z
    .object({
      type: z.string().optional(),
      org: z.string().optional(),
      repo: z.string().optional(),
    })
    .nullish(),
  alias: z.array(z.object({ domain: z.string() })).optional(),
  targets: z
    .object({
      production: z
        .object({ alias: z.array(z.string()).optional() })
        .optional(),
    })
    .optional(),
});

const projectsSchema = z.object({ projects: z.array(remoteProjectSchema) });

/** One Vercel project, as the mapping menu offers it. */
export interface RemoteProject {
  readonly id: string;
  readonly name: string;
  /** owner/repo when Vercel built it from a GitHub repository. */
  readonly repo: string | null;
  readonly domains: readonly string[];
}

const headers = (token: string) => ({ Authorization: `Bearer ${token}` });

function scoped(path: string, query: Record<string, string>, teamId?: string) {
  const params = new URLSearchParams(query);
  if (teamId) {
    params.set("teamId", teamId);
  }
  return `${API}${path}?${params}`;
}

/** The projects this token can see, for the person to map to their own. */
export async function listVercelProjects(
  token: string,
  teamId?: string,
  fetchImpl: ProviderFetch = fetch,
): Promise<RemoteProject[]> {
  const body = projectsSchema.safeParse(
    await getJson(
      fetchImpl,
      scoped("/v9/projects", { limit: "100" }, teamId),
      headers(token),
    ),
  );
  if (!body.success) {
    throw new ProviderError("unavailable", "answered with an unfamiliar shape");
  }
  return body.data.projects.map((project) => ({
    id: project.id,
    name: project.name,
    repo:
      project.link?.type === "github" && project.link.org && project.link.repo
        ? `${project.link.org}/${project.link.repo}`
        : null,
    domains: [
      ...(project.alias ?? []).map((alias) => alias.domain),
      ...(project.targets?.production?.alias ?? []),
    ],
  }));
}

/**
 * The person's project a Vercel project most likely is: the same repository,
 * or else the same address. Null when neither matches; they choose then.
 */
export function suggestProject(
  remote: RemoteProject,
  projects: readonly { id: string; liveUrl: string | null }[],
): string | null {
  const byRepo = projects.find(
    (project) =>
      remote.repo && project.id.toLowerCase() === remote.repo.toLowerCase(),
  );
  if (byRepo) {
    return byRepo.id;
  }
  const hosts = new Set(remote.domains.map((domain) => domain.toLowerCase()));
  const byDomain = projects.find((project) => {
    try {
      return (
        project.liveUrl !== null &&
        hosts.has(new URL(project.liveUrl).hostname.toLowerCase())
      );
    } catch {
      return false;
    }
  });
  return byDomain?.id ?? null;
}

/** Proves a token works, without keeping anything. */
export async function verifyVercel(
  token: string,
  teamId?: string,
  fetchImpl: ProviderFetch = fetch,
): Promise<void> {
  try {
    await getJson(
      fetchImpl,
      scoped("/v9/projects", { limit: "1" }, teamId),
      headers(token),
    );
  } catch (error) {
    if (error instanceof ProviderError && error.kind === "rejected") {
      throw new ProviderError(
        "rejected",
        "Vercel didn't accept that token. Check it hasn't expired, and that it can see the team you chose.",
        error.status,
      );
    }
    throw error;
  }
}

const stateOf = (deployment: Deployment) =>
  (deployment.state ?? deployment.readyState ?? "").toUpperCase();
const atOf = (deployment: Deployment) =>
  deployment.created ?? deployment.createdAt ?? 0;

function agoWords(thenMs: number, nowMs: number): string {
  const hours = Math.floor((nowMs - thenMs) / 3_600_000);
  if (hours < 1) {
    return "less than an hour ago";
  }
  if (hours < 48) {
    return `${hours} ${hours === 1 ? "hour" : "hours"} ago`;
  }
  return `${Math.floor(hours / 24)} days ago`;
}

const LIVE = new Set(["READY"]);
const FAILED = new Set(["ERROR"]);

async function deployments(
  token: string,
  query: Record<string, string>,
  teamId: string | undefined,
  fetchImpl: ProviderFetch,
): Promise<Deployment[]> {
  const body = deploymentsSchema.safeParse(
    await getJson(
      fetchImpl,
      scoped("/v6/deployments", query, teamId),
      headers(token),
    ),
  );
  if (!body.success) {
    throw new ProviderError("unavailable", "answered with an unfamiliar shape");
  }
  return body.data.deployments;
}

const visitorsSchema = z.object({
  data: z.array(z.object({ devices: z.number().optional() })),
});

/**
 * Visitors over 30 days from Vercel Web Analytics, when the project has it.
 * Null when the plan or project has no analytics: that is not an error.
 * Daily visitors are added up, so someone who returns counts on each day.
 */
async function visitors(
  token: string,
  projectId: string,
  teamId: string | undefined,
  now: Date,
  fetchImpl: ProviderFetch,
): Promise<number | null> {
  const query = {
    projectId,
    environment: "production",
    from: new Date(now.getTime() - 30 * DAY_MS).toISOString(),
    to: now.toISOString(),
    granularity: "day",
  };
  const params = new URLSearchParams(query);
  if (teamId) {
    params.set("teamId", teamId);
  }
  try {
    const body = visitorsSchema.safeParse(
      await getJson(
        fetchImpl,
        `https://vercel.com/api/web/insights/timeseries?${params}`,
        headers(token),
      ),
    );
    if (!body.success) {
      return null;
    }
    return body.data.data.reduce((sum, day) => sum + (day.devices ?? 0), 0);
  } catch {
    // No analytics on this plan or project, or it could not be asked: no column.
    return null;
  }
}

export interface VercelReading {
  readonly checks: ProjectCheck[];
  /** What could not be read, in words, one line each. */
  readonly notes: string[];
}

/** One mapped Vercel project's Results: the latest deploy, failures, visitors. */
async function readProject(
  token: string,
  teamId: string | undefined,
  mapping: ConnectionMapping,
  now: Date,
  fetchImpl: ProviderFetch,
): Promise<ProjectCheck[]> {
  const base = {
    repo: mapping.repo,
    runAt: now.toISOString(),
    runBy: "Vercel",
    simulated: false,
  } as const;
  const [[latest], week] = await Promise.all([
    deployments(
      token,
      { projectId: mapping.external, target: "production", limit: "1" },
      teamId,
      fetchImpl,
    ),
    deployments(
      token,
      {
        projectId: mapping.external,
        since: String(now.getTime() - 7 * DAY_MS),
        limit: "100",
      },
      teamId,
      fetchImpl,
    ),
  ]);
  const checks: ProjectCheck[] = [];
  const name = mapping.name || "this project";
  if (latest) {
    const state = stateOf(latest);
    const when = agoWords(atOf(latest), now.getTime());
    checks.push({
      ...base,
      analysis: "vercel-deploy",
      label: "Deploy",
      verdict: LIVE.has(state)
        ? "Live"
        : FAILED.has(state)
          ? "Failed"
          : state === "CANCELED"
            ? "Cancelled"
            : "Building",
      tone: LIVE.has(state) ? "yes" : FAILED.has(state) ? "no" : "if",
      detail: `The latest production deploy of ${name} is ${state.toLowerCase() || "unknown"}, started ${when}.`,
      source: `Vercel · ${week.length} ${week.length === 1 ? "deploy" : "deploys"} in 7 days`,
    });
  }
  const failed = week.filter((deployment) => FAILED.has(stateOf(deployment)));
  checks.push({
    ...base,
    analysis: "vercel-failed",
    label: "Failed deploys",
    verdict: `${failed.length} failed`,
    tone: failed.length === 0 ? "yes" : failed.length < 3 ? "if" : "no",
    measure: { value: failed.length, unit: "", better: "lower" },
    detail: `${failed.length} of ${week.length} deploys of ${name} failed in the last 7 days, preview and production.`,
    source: `Vercel · ${week.length} ${week.length === 1 ? "deploy" : "deploys"}`,
  });
  const seen = await visitors(token, mapping.external, teamId, now, fetchImpl);
  if (seen !== null) {
    checks.push({
      ...base,
      analysis: "vercel-visitors",
      label: "Visitors",
      verdict: `${seen} visitors`,
      tone: seen > 0 ? "yes" : "if",
      measure: { value: seen, unit: "", better: "higher" },
      detail: `${seen} visitors to ${name} in the last 30 days, from Vercel Web Analytics, added up day by day. Someone who comes back is counted on each day.`,
      source: "Vercel Web Analytics · 30 days",
    });
  }
  return checks;
}

/** Every mapped Vercel project, read. A project that has gone is noted, not fatal. */
export async function readVercel(input: {
  token: string;
  teamId?: string | undefined;
  mappings: readonly ConnectionMapping[];
  now: Date;
  fetchImpl?: ProviderFetch | undefined;
}): Promise<VercelReading> {
  const fetchImpl = input.fetchImpl ?? fetch;
  const checks: ProjectCheck[] = [];
  const notes: string[] = [];
  for (const mapping of input.mappings) {
    try {
      checks.push(
        ...(await readProject(
          input.token,
          input.teamId,
          mapping,
          input.now,
          fetchImpl,
        )),
      );
    } catch (error) {
      if (error instanceof ProviderError && error.kind === "missing") {
        notes.push(`${mapping.name || "A project"} is gone from Vercel.`);
        continue;
      }
      throw error;
    }
  }
  return { checks, notes };
}
