// @vitest-environment node

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { briefingText, type Json } from "buffalo-projects-mcp/servers";
import { afterEach, describe, expect, it, vi } from "vitest";

import { createPublicMcpServer } from "@/adapters/mcp/publicServer";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const SITE = "https://buffaloprojects.com";
const AT = new Date("2026-12-22T14:00:00.000Z");

const event = (kind: string, title: string, at: string) => ({
  kind,
  title,
  at,
  url: null,
});
const program = (id: string, deadline: string, fit: string, more = {}) => ({
  id,
  name: id,
  deadline,
  status: "deadline",
  fit,
  sourceUrl: `https://example.org/${id}`,
  checkedAt: "2026-12-21T09:00:00.000Z",
  submitted: false,
  ...more,
});
const record = {
  recent: [
    event("check", "Site is up", "2026-12-22T08:00:00.000Z"),
    event("commit", "fix typo", "2026-12-21T12:00:00.000Z"),
    event("release", "v2", "2026-12-19T12:00:00.000Z"),
    event("release", "v1", "2026-11-01T12:00:00.000Z"),
  ],
};
const funding = {
  programs: [
    program("past", "2026-12-21", "open"),
    program("applied", "2026-12-24", "open", { submitted: true }),
    program("elsewhere", "2026-12-25", "not-for-you"),
    program("luminate", "2027-01-11", "unknown"),
    program("far", "2027-03-01", "open"),
  ],
  missing: [
    { question: "Are you MWBE certified?", programs: ["far"] },
    { question: "When did you start?", programs: ["luminate"] },
  ],
};
const handoffs = { forYourPerson: [] };

describe("buffalo.now { brief: true }", () => {
  it("says one change, one deadline and the one question that deadline turns on", () => {
    expect(
      briefingText({
        site: SITE,
        at: AT,
        handoffs,
        focus: { name: "Koda", record, funding },
      }),
    ).toBe(
      [
        "Buffalo Projects, Koda:",
        'Changed: release "v2", 2026-12-19',
        "Deadline: luminate closes 2027-01-11; whether its stated rules admit this project waits on a company fact. Source: https://example.org/luminate, checked 2026-12-21",
        `Needs you: When did you start? luminate asks. Answer on the project: ${SITE}/projects`,
      ].join("\n"),
    );
  });

  it("says what the project's people added before a program nobody chose, and asks nothing about that program", () => {
    const added = (kind: string, path: string, date: string) => ({
      path,
      kind,
      title: "The one",
      organization: "A host",
      date,
      state: "open",
    });
    const say = (item: Json) =>
      briefingText({
        site: SITE,
        at: AT,
        handoffs,
        focus: {
          name: "Koda",
          record: { ...record, added: [item] },
          funding,
        },
      }).split("\n");
    expect(say(added("event", "/events/one", "2027-01-15")).slice(2)).toEqual([
      `Next: Event added to it: The one, A host, on 2027-01-15 (${SITE}/events/one)`,
    ]);
    // Their own program: the question it turns on is worth asking.
    expect(
      say(added("funding", "/funding/luminate", "2027-01-11")).slice(2),
    ).toEqual([
      `Next: Funding added to it: The one, A host, closes 2027-01-11 (${SITE}/funding/luminate)`,
      `Needs you: When did you start? luminate asks. Answer on the project: ${SITE}/projects`,
    ]);
    // Months away isn't this morning's line.
    expect(say(added("event", "/events/one", "2027-04-01"))[2]).toMatch(
      /^Deadline: luminate/u,
    );
  });

  it("never says a program we can't decide waits on a company fact, or that its rules are met", () => {
    const text = briefingText({
      site: SITE,
      at: AT,
      handoffs,
      focus: {
        name: "Koda",
        record,
        funding: {
          programs: [program("grant", "2027-01-11", "check")],
          missing: [],
        },
      },
    });
    expect(text).toContain(
      "Deadline: grant closes 2027-01-11; we can't tell from its page whether it takes this project, so read it first.",
    );
  });

  it("puts a handoff waiting on the person before a company fact", () => {
    const text = briefingText({
      site: SITE,
      at: AT,
      handoffs: {
        forYourPerson: [{ ask: "Approve the link", link: `${SITE}/h/1` }],
      },
      focus: { name: "Koda", record, funding },
    });
    expect(text).toContain(`Needs you: "Approve the link" (${SITE}/h/1)`);
    expect(text).not.toContain("When did you start?");
  });

  it("never reports a failed read as nothing happening", () => {
    const text = briefingText({
      site: SITE,
      at: AT,
      handoffs: null,
      focus: { name: "Koda", record: null, funding: null },
    });
    expect(text.match(/could not be read just now/gu)).toHaveLength(3);
    expect(text).not.toMatch(/\bno (commit|funding deadline)/u);
  });

  it("answers over the protocol in text only, reading nothing it doesn't use", async () => {
    vi.stubEnv("BUFFALO_TOKEN", "bpk_test.secret");
    const answers = new Map<string, object>([
      [
        "/api/projects",
        { projects: [{ project: { id: "p1", name: "Koda" } }] },
      ],
      ["/api/handoffs", handoffs],
      ["/api/projects/p1", record],
      ["/api/projects/p1/funding", funding],
    ]);
    const read: string[] = [];
    vi.stubGlobal("fetch", async (...args: Parameters<typeof fetch>) => {
      const { pathname } = new URL(new Request(...args).url);
      read.push(pathname);
      return Response.json(answers.get(pathname) ?? {});
    });
    const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
    const server = createPublicMcpServer({ record: true });
    const client = new Client({ name: "briefing-test", version: "0.0.0" });
    await Promise.all([server.connect(serverSide), client.connect(clientSide)]);
    const answer = await client.callTool({
      name: "buffalo.now",
      arguments: { brief: true },
    });
    await Promise.all([client.close(), server.close()]);
    expect(answer.isError).not.toBe(true);
    expect(answer.content).toHaveLength(1);
    expect(JSON.stringify(answer.content)).toContain("Buffalo Projects, Koda:");
    expect(read.sort()).toEqual([...answers.keys()].sort());
  });
});
