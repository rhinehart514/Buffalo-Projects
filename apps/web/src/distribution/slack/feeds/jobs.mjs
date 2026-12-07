import { readFile, writeFile, rename } from "node:fs/promises";
import { URL } from "node:url";

import { FIRST_PARTY_CLIENT_HEADER } from "../../../lib/publicMcp.mjs";
const { fetch, AbortSignal } = globalThis;

const ENDPOINT = "https://buffaloprojects.com/mcp";
const REMEMBERED = 3000;

function safeLink(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password
      ? url.href
      : null;
  } catch {
    return null;
  }
}

const PERIODS = {
  hour: "an hour",
  year: "a year",
  month: "a month",
  week: "a week",
  day: "a day",
};
const dollars = (amount) =>
  "$" +
  amount.toLocaleString("en-US", {
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    maximumFractionDigits: 2,
  });

/** Pay exactly as the employer posted it; nothing estimated is ever shown. */
export function postedPay(pay) {
  if (pay?.provenance !== "disclosed") return null;
  if (pay.display) return pay.display;
  const amounts = [pay.min, pay.max].filter(
    (amount) => Number.isFinite(amount) && amount > 0,
  );
  if (!amounts.length || pay.currency !== "USD" || !PERIODS[pay.period])
    return null;
  const range = [...new Set(amounts)].map(dollars).join("–");
  return `${range} ${PERIODS[pay.period]}`;
}

/**
 * New openings from the public read-only `search_jobs` tool, most relevant to
 * builders first. Only source facts are kept; pay only when the posting stated it.
 */
export async function readNewJobs(since, limit = 50, fetcher = fetch) {
  if (!Number.isFinite(Date.parse(since)))
    throw new Error("Invalid job window");
  const response = await fetcher(ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
      [FIRST_PARTY_CLIENT_HEADER]: "buffalo-slack-jobs",
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "tools/call",
      params: {
        name: "search_jobs",
        arguments: { newSince: since, sort: "builder-fit", limit },
      },
    }),
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) throw new Error("Buffalo Projects jobs unavailable");
  const raw = await response.text();
  const body = /^(data|event):/.test(raw)
    ? raw
        .split("\n")
        .filter((line) => line.startsWith("data:"))
        .map((line) => line.slice(5).trim())
        .join("\n")
    : raw;
  const envelope = JSON.parse(body);
  if (envelope.error || envelope.result?.isError)
    throw new Error("Buffalo Projects job search failed");
  const data = envelope.result?.structuredContent;
  if (
    !Array.isArray(data?.jobs) ||
    !Number.isInteger(data.pagination?.totalMatching) ||
    !Number.isFinite(Date.parse(data.coverage?.checkedAt))
  )
    throw new Error("Buffalo Projects jobs response changed");
  const jobs = [];
  for (const job of data.jobs) {
    const url = safeLink(job.applicationUrl);
    if (
      !job.id ||
      !String(job.id).trim() ||
      !job.title ||
      !job.employer ||
      !url
    )
      continue;
    const mode = job.workMode;
    jobs.push({
      id: job.id,
      title: job.title,
      employer: job.employer,
      location: job.location?.display || null,
      workMode: mode && mode !== "unknown" ? mode : null,
      pay: postedPay(job.compensation),
      url,
    });
  }
  return {
    jobs,
    total: data.pagination.totalMatching,
    checkedAt: data.coverage.checkedAt,
  };
}

/** Durable "already posted" memory. Advanced only after a confirmed send. */
export async function readState(file) {
  try {
    const state = JSON.parse(await readFile(file, "utf8"));
    if (!Array.isArray(state.ids) || !Number.isFinite(Date.parse(state.since)))
      throw new Error("Jobs feed state is damaged; refusing to guess");
    return state;
  } catch (error) {
    if (error.code === "ENOENT") return { since: null, ids: [] };
    throw error;
  }
}

export async function advanceState(file, draft) {
  const next = draft.advance;
  if (
    !next ||
    !Array.isArray(next.ids) ||
    !Number.isFinite(Date.parse(next.since))
  )
    throw new Error("Draft carries no jobs feed position");
  const state = await readState(file);
  const ids = [...new Set([...state.ids, ...next.ids])].slice(-REMEMBERED);
  await writeFile(`${file}.tmp`, JSON.stringify({ since: next.since, ids }), {
    mode: 0o600,
  });
  await rename(`${file}.tmp`, file);
}
