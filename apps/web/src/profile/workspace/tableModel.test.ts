import { describe, expect, it } from "vitest";

import { composeTable, type TableInput } from "./tableModel";

import { applyMove, openExchange, receiveQuestion } from "@/exchanges/core";
import { NO_PAPERS } from "@/papers/contracts";
import type { ImportedProject } from "@/projectImport/github";
import type { ImportState } from "@/projectImport/model";
import { NO_WANTS } from "@/wants/contracts";

const NOW = Date.parse("2026-11-24T15:00:00Z");
const at = (day: number) => new Date(Date.UTC(2026, 10, day, 15));

function project(over: Partial<ImportedProject>): ImportedProject {
  return {
    fullName: "me/radar",
    name: "radar",
    owner: "me",
    ownerIsOrg: false,
    private: false,
    description: "Rodent complaints by block",
    topics: [],
    languages: [],
    liveUrl: "https://radar.example.org",
    liveUrlSource: null,
    liveStatus: 200,
    lastDeploy: null,
    deployHistory: [],
    iconUrl: null,
    lastCommit: null,
    pushedAt: "2026-11-23T12:00:00Z",
    commits30d: 12,
    commitsCapped: false,
    agentCommits30d: 0,
    activeDays30d: 4,
    people: ["me"],
    agents: [],
    stage: "live",
    findings: [],
    commitsByDay: [0, 0, 3, 0, 0, 0, 5, 4, 0, 0, 0, 0, 0, 0],
    ...over,
  };
}

const state = (projects: ImportedProject[]): ImportState => ({
  login: "me",
  source: "oauth",
  projects,
  importedAt: "2026-11-24T08:00:00.000Z",
  choices: {},
});

const base: TableInput = {
  name: "Jacob",
  state: null,
  checks: [],
  handoffs: [],
  exchanges: [],
  wants: NO_WANTS,
  papers: NO_PAPERS,
  nowMs: NOW,
};

const ask = (who: string, projectId?: string) =>
  openExchange(
    {
      kind: "ask",
      subject: "Would you try it on two routes?",
      with: { kind: "organization", name: who },
      about: projectId ? { projectId } : undefined,
      sent: true,
    },
    `ask-${who}`,
    at(18),
  );

const agreement = (payWithinDays: number) =>
  applyMove(
    applyMove(
      openExchange(
        {
          kind: "agreement",
          subject: "Menu redesign",
          with: { kind: "organization", name: "Allen Street Cafe" },
          terms: { work: "A menu.", amountCents: 60_000, payWithinDays },
          sent: true,
        },
        "g1",
        at(2),
      ),
      { did: "signed" },
      "link",
      at(3),
    ),
    { did: "delivered" },
    "owner",
    at(6),
  );

describe("composeTable", () => {
  it("gives someone with nothing connected one row, and asks what they're after", () => {
    const table = composeTable(base);
    expect(table.rows.map((row) => row.id)).toEqual(["you"]);
    expect(table.askWants).toBe(true);
    expect(table.rows[0]?.cells.open).toEqual({
      text: "say what you’re after",
      tone: "offer",
    });
    expect(table.connected).toBe(false);
  });

  it("puts each project on a row with what was read, asked and answered", () => {
    const answered = applyMove(
      ask("Amherst Pest", "me/radar"),
      { did: "answered", note: "Yes." },
      "link",
      at(20),
    );
    const table = composeTable({
      ...base,
      state: state([project({})]),
      exchanges: [answered, ask("Erie Pest", "me/radar")],
    });
    const [radar] = table.rows;
    expect(radar).toMatchObject({
      id: "me/radar",
      name: "radar",
      sub: "me/radar · radar.example.org",
    });
    expect(radar?.cells).toMatchObject({
      live: { text: "up", tone: "good" },
      shipping: { text: "12" },
      asked: {
        text: "1 of 2",
        tone: "good",
        sub: "answered",
        marks: { filled: 1, total: 2 },
      },
      agreed: { text: "agree", tone: "offer" },
    });
    expect(radar?.cells.shipping.squares).toHaveLength(14);
    expect(radar?.next.text).toBe("Amherst Pest answered: Yes.");
    expect(radar?.panels.asked?.lines).toHaveLength(2);
    expect(table.projects).toEqual([{ id: "me/radar", name: "radar" }]);
  });

  it("makes client work its own row, and says in red when payment is late", () => {
    const late = composeTable({ ...base, exchanges: [agreement(7)] });
    const [work] = late.rows;
    expect(work).toMatchObject({
      id: "work:g1",
      name: "Menu redesign",
      sub: "Work for Allen Street Cafe",
    });
    expect(work?.cells.agreed.text).toBe("$600");
    expect(work?.cells.owed).toEqual({
      text: "$600",
      tone: "bad",
      sub: "11 days late",
    });
    expect(work?.next.question?.yes).toBe("It’s paid");
    const onTime = composeTable({ ...base, exchanges: [agreement(30)] });
    expect(onTime.rows[0]?.cells.owed).toEqual({
      text: "$600",
      tone: "plain",
      sub: "due Dec 6",
    });
  });

  it("keeps the person's own row last and lifts whatever needs them", () => {
    const incoming = receiveQuestion(
      { from: "Priya Shah", question: "Free in January?" },
      "q1",
      at(24),
    );
    const table = composeTable({
      ...base,
      state: state([
        project({}),
        project({ fullName: "me/puck", name: "puck", liveStatus: 503 }),
      ]),
      exchanges: [incoming],
    });
    expect(table.rows.at(-1)?.id).toBe("you");
    expect(table.rows.at(-1)?.next.question?.onYes).toEqual({
      kind: "reply",
      exchangeId: "q1",
    });
    expect(table.rows[0]?.id).toBe("me/puck");
    expect(table.rows[0]?.cells.live).toEqual({ text: "503", tone: "bad" });
  });

  it("shows the agent column only once an agent has done something", () => {
    const labels = (input: TableInput) =>
      composeTable(input).bands.flatMap((band) =>
        band.columns.map((column) => column.label),
      );
    const withProject = { ...base, state: state([project({})]) };
    expect(labels(withProject)).not.toContain("Agent");
    expect(
      labels({
        ...withProject,
        checks: [
          {
            repo: "me/radar",
            analysis: "buyers",
            verdict: "50% buy",
            tone: "if",
            detail: "",
            source: "",
            simulated: true,
            runAt: "2026-11-20T12:00:00.000Z",
            runBy: "Claude",
          },
        ],
      }),
    ).toContain("Agent");
  });

  it("writes one sentence about the person from what they said and hold", () => {
    const table = composeTable({
      ...base,
      wants: {
        wants: ["clients"],
        terms: { rate: "$90/hour" },
        saidAt: at(20).toISOString(),
      },
      papers: {
        papers: [{ kind: "taxForm", saidAt: at(20).toISOString() }],
      },
    });
    expect(table.sentence).toBe(
      "Taking on clients. $90/hour. Holds a tax form.",
    );
    expect(table.askWants).toBe(false);
    expect(table.rows.at(-1)?.cells.open).toMatchObject({
      text: "5",
      sub: "1 ready",
      marks: { filled: 1, total: 5 },
    });
  });

  it("puts open roles on the project whose name they were matched to, and nowhere else", () => {
    const role = (projectTitle: string, jobTitle: string) => ({
      projectId: "p1",
      projectTitle,
      jobTitle,
      employer: "Moog",
      location: "East Aurora",
      kind: "Full-time",
      path: `/jobs/${jobTitle.toLowerCase().replace(/\s+/g, "-")}`,
      because: ["radar"],
    });
    const table = composeTable({
      ...base,
      state: state([
        project({}),
        project({ fullName: "me/puck", name: "puck" }),
      ]),
      roles: [role("Radar", "Radar Engineer"), role("Unrelated", "Welder")],
    });
    const radar = table.rows.find((row) => row.id === "me/radar");
    expect(radar?.cells.open).toEqual({
      text: "1",
      tone: "plain",
      sub: "role",
    });
    expect(radar?.panels.open?.lines).toEqual([
      {
        id: "/jobs/radar-engineer",
        lead: "Radar Engineer",
        detail: "Moog · East Aurora",
        note: "Shares: radar.",
        action: { label: "Open the role", href: "/jobs/radar-engineer" },
      },
    ]);
    expect(
      table.rows.find((row) => row.id === "me/puck")?.cells.open.text,
    ).toBe("");
  });

  it("lists what the record can stand behind, each line naming who stands behind it", () => {
    const paid = applyMove(agreement(30), { did: "paid" }, "link", at(20));
    const table = composeTable({
      ...base,
      exchanges: [paid],
      wants: { wants: ["clients"], terms: {}, saidAt: at(20).toISOString() },
    });
    expect(table.record.map((line) => [line.lead, line.detail])).toEqual([
      [
        "Menu redesign: delivered and paid, $600.",
        "Allen Street Cafe · Allen Street Cafe · said 4 days ago",
      ],
      ["Taking on clients.", "You · You · said 4 days ago"],
      [
        "Worked with Allen Street Cafe on Menu redesign.",
        "Allen Street Cafe · Allen Street Cafe · said 3 weeks ago",
      ],
    ]);
  });
});
