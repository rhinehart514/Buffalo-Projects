import { describe, expect, it } from "vitest";

import { FOR_YOU_MAX, forYou } from "./forYou";
import { onwardStep } from "./onwardStep";
import { composeTable, type TableInput } from "./tableModel";

import { openExchange, receiveQuestion, recordOpen } from "@/exchanges/core";
import { NO_PAPERS } from "@/papers/contracts";
import type { ImportedProject } from "@/projectImport/github";
import type { ProductStage, ProductState } from "@/projectImport/productState";
import { NO_WANTS } from "@/wants/contracts";

const NOW = Date.parse("2026-11-24T15:00:00Z");
const at = (day: number, hour = 15) => new Date(Date.UTC(2026, 10, day, hour));

const repo = {
  fullName: "me/puckapi",
  name: "puckapi",
  owner: "me",
  ownerIsOrg: false,
  private: false,
  description: "A free hockey stats API",
  topics: [],
  languages: [],
  liveUrl: "https://puckapi.dev",
  liveUrlSource: null,
  liveStatus: 200,
  lastDeploy: null,
  deployHistory: [],
  iconUrl: null,
  lastCommit: null,
  pushedAt: "2026-11-23T12:00:00Z",
  commits30d: 0,
  commitsCapped: false,
  agentCommits30d: 0,
  activeDays30d: 0,
  people: ["me"],
  agents: [],
  stage: "live",
  findings: [],
  commitsByDay: [],
} satisfies ImportedProject;

const base: TableInput = {
  name: "Jacob",
  state: {
    login: "me",
    source: "oauth",
    projects: [repo],
    importedAt: "2026-11-24T08:00:00.000Z",
    choices: {},
  },
  checks: [],
  handoffs: [],
  exchanges: [],
  wants: NO_WANTS,
  papers: NO_PAPERS,
  nowMs: NOW,
};

const sendTo = (name: string, id: string) =>
  openExchange(
    {
      kind: "share",
      subject: "puckapi",
      with: { kind: "person", name },
      about: { projectId: "me/puckapi" },
      sent: true,
    },
    id,
    at(20),
  );

describe("for you", () => {
  it("draws nothing when nothing is waiting", () => {
    expect(forYou(composeTable(base))).toEqual([]);
  });

  it("names who has not opened what was sent, with their link to copy again", () => {
    const items = forYou(
      composeTable({
        ...base,
        exchanges: [
          sendTo("Coach Dana", "share-dana"),
          recordOpen(sendTo("Tasha Okafor", "share-tasha"), at(22)),
        ],
      }),
    );
    const unopened = items.filter((item) => item.move.kind === "copy");
    expect(unopened).toHaveLength(1);
    expect(unopened[0]).toMatchObject({
      title: "Coach Dana hasn’t opened puckapi",
      waitingOn: "Coach Dana",
      move: { kind: "copy", exchangeId: "share-dana" },
    });
  });

  it("puts a question waiting on the person first, and answers it on their thread", () => {
    const items = forYou(
      composeTable({
        ...base,
        exchanges: [
          sendTo("Coach Dana", "share-dana"),
          receiveQuestion(
            { from: "Mika Laine", question: "Can we use it?" },
            "q-mika",
            at(23),
          ),
        ],
      }),
    );
    expect(items.map((item) => item.title)).toEqual([
      "Mika Laine asks: Can we use it?",
      "Coach Dana hasn’t opened puckapi",
    ]);
    expect(items[0]?.move).toEqual({
      kind: "open",
      label: "Answer",
      href: "/app?view=people&person=mika-laine",
    });
  });

  it("shows three at most", () => {
    const items = forYou(
      composeTable({
        ...base,
        exchanges: ["A One", "B Two", "C Three", "D Four"].map((name, index) =>
          sendTo(name, `share-${index}`),
        ),
      }),
    );
    expect(items).toHaveLength(FOR_YOU_MAX);
  });
});

const product = (stage: ProductStage, next: string | null): ProductState => ({
  stage,
  word: stage,
  proof: "",
  line: stage,
  quiet: false,
  path: [],
  next: next ? { stage: "building", word: next, needs: "", line: "" } : null,
  lastAt: null,
  last: "nothing yet",
});

describe("a project's step onward", () => {
  it("asks for an address or a picture at Idea, a working link while Building, and a send once Live", () => {
    const row = (stage: ProductStage, next: string | null) => ({
      projectId: "p",
      owner: null,
      product: product(stage, next),
    });
    expect(onwardStep(row("idea", "Building"))).toEqual({
      text: "Add an address or a picture",
      meta: "Moves to Building",
      send: false,
    });
    expect(onwardStep(row("building", "Live"))?.text).toBe(
      "Add a working link",
    );
    expect(onwardStep(row("live", "Used"))).toEqual({
      text: "Send it to someone",
      meta: "Moves to Used when they open it",
      send: true,
    });
    expect(onwardStep(row("used", "Paid"))?.meta).toBeUndefined();
    expect(onwardStep(row("paid", null))).toBeNull();
    expect(
      onwardStep({
        ...row("idea", "Building"),
        owner: { name: "Sam", initials: "S", photo: null },
      }),
    ).toBeNull();
  });
});
