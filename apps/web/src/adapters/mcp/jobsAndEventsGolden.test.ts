// @vitest-environment node

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { GET as eventsOverHttp } from "../../../app/api/events/route";
import { GET as jobsOverHttp } from "../../../app/api/jobs/route";
import { createPublicMcpServer } from "./publicServer";
import { PUBLISHED_JOBS_SNAPSHOT } from "@/jobs/publishedSnapshot";

/**
 * What agents and /api answer about jobs and events, over the fixed sample.
 * Change a line here only when the answer was meant to change.
 */

const JOB = PUBLISHED_JOBS_SNAPSHOT.jobs[0]?.id ?? "";
const QUESTIONS = [
  ["search_jobs", {}],
  ["search_jobs", { query: "nurse jobs with pay listed", limit: 3 }],
  ["search_jobs", { query: "purple submarine whisperer" }],
  ["search_jobs", { workMode: "remote", sort: "builder-fit", limit: 3 }],
  ["search_jobs", { cursor: "junk" }],
  ["get_job", { id: JOB }],
  ["get_job", { id: "no-such-job" }],
  ["list_job_sources", { limit: 2 }],
  ["get_jobs_report", { edition: "2026-10" }],
  ["get_pay_by_role", { role: "astronaut" }],
  ["get_pay_by_role", { role: "registered nurses" }],
  ["get_industry_employment", { industry: "62", county: "Erie" }],
  ["get_industry_employment", { county: "Kings" }],
  ["search_events", { query: "library", limit: 3 }],
  ["search_events", { query: "robot yoga zzz startup" }],
  ["search_events", { from: "2026-12-20", to: "2026-12-01" }],
  ["get_event", { id: "no-such-event" }],
  ["list_event_sources", { limit: 2 }],
  ["report_job_issue", { jobId: JOB, reason: "closed" }],
  ["report_job_issue", { jobId: "gone", reason: "closed" }],
] as const;

const item = z.object({ id: z.string() }).transform(({ id }) => id);
/** Which jobs and events were found; the rest of an answer only by name. */
const parts = z.object({
  total: z.number().optional(),
  jobs: z.array(item).optional().catch(undefined),
  events: z.array(item).optional(),
  sources: z
    .array(z.unknown())
    .transform((all) => all.length)
    .optional(),
  job: item.nullable().optional(),
  event: item.nullable().optional(),
  relaxed: z.json().optional(),
  noMatch: z.json().optional(),
  pagination: z.json().optional(),
});
const found = (answer: z.core.util.JSONType) => ({
  ...parts.parse(answer),
  says: Object.keys(z.looseObject({}).parse(answer)).join(" "),
});
const text = z
  .object({ content: z.tuple([z.object({ text: z.string() })]).rest(z.any()) })
  .transform(({ content }) => content[0].text);

const saved: string[] = [];
const agent = new Client({ name: "golden", version: "0" });

beforeAll(async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-10-23T14:00:00Z"));
  const server = createPublicMcpServer({
    jobs: {
      reports: {
        identifier: "ip:test",
        limit: async () => null,
        findJob: (id) =>
          id === "gone"
            ? null
            : {
                slug: "a-job",
                recordId: id,
                employer: "An employer",
                sourceId: "a-source",
                sourceOrganization: null,
              },
        save: async ({ jobId }) => void saved.push(jobId),
        salt: () => "salt",
        now: () => new Date(),
      },
    },
  });
  const [here, there] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(there), agent.connect(here)]);
});
afterAll(async () => {
  await agent.close();
  vi.useRealTimers();
});

describe("jobs and events", () => {
  it("offers agents the same tools", async () => {
    const asked = new Set<string>(QUESTIONS.map(([name]) => name));
    const { tools } = await agent.listTools();
    expect(
      tools
        .filter(({ name }) => asked.has(name))
        .map(({ name, title, annotations, inputSchema }) => ({
          name,
          title,
          reads: annotations?.readOnlyHint,
          takes: Object.keys(inputSchema.properties ?? {}).join(" "),
        })),
    ).toMatchSnapshot();
  });

  it.each(QUESTIONS)("%s %j", async (name, question) => {
    const told = await agent.callTool({ name, arguments: { ...question } });
    expect(
      told.isError
        ? { error: text.parse(told) }
        : found(z.json().parse(JSON.parse(text.parse(told)))),
    ).toMatchSnapshot();
  });

  it("keeps a report of a job it knows, and only that", () => {
    expect(saved).toEqual(["a-job"]);
  });

  it.each([
    ["jobs", "?q=nurse&limit=3"],
    ["jobs", "?limit=no"],
    ["events", "?q=library&limit=3"],
    ["events", "?topic=tech,startups&limit=3"],
    ["events", "?limit=many"],
    ["events", "?city=buffalo"],
  ])("GET /api/%s%s", async (kind, query) => {
    const answer = await (kind === "jobs" ? jobsOverHttp : eventsOverHttp)(
      new Request(`https://buffaloprojects.com/api/${kind}${query}`),
    );
    const body = z.json().parse(await answer.json());
    expect({
      status: answer.status,
      headers: Object.fromEntries(answer.headers),
      body: answer.ok ? found(body) : body,
    }).toMatchSnapshot();
  });
});
