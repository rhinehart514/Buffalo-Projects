// @vitest-environment jsdom
import { JSDOM } from "jsdom";
import type {
  CallToolResult,
  JSONRPCNotification,
  JSONRPCRequest,
} from "@modelcontextprotocol/sdk/types.js";
import { afterEach, describe, expect, it, vi } from "vitest";

import { projectsCardHtml } from "./generated/projects-card-html";

const windows: JSDOM[] = [];
afterEach(() => {
  windows.splice(0).forEach((dom) => dom.window.close());
});

type Message = JSONRPCRequest | JSONRPCNotification;
const asText = <T>(value: T, summary?: string): CallToolResult => ({
  content: [
    ...(summary ? [{ type: "text" as const, text: summary }] : []),
    { type: "text" as const, text: JSON.stringify(value) },
  ],
});

const portfolio = {
  projects: [
    {
      project: { id: "quiet-one", name: "Quiet one", line: "" },
      state: {
        stage: "idea",
        activity: Array(14).fill(0),
        sources: [],
        attention: [
          {
            why: "quiet",
            title: "Nothing has moved",
            since: "2026-06-12T18:51:02.536Z",
          },
        ],
      },
    },
    {
      project: { id: "busy-one", name: "Busy one", line: "Ships every day." },
      state: {
        stage: "live",
        activity: [0, 1, 2, 0, 0, 3, 0, 0, 0, 0, 0, 0, 4, 1],
        sources: [{ kind: "repo", label: "you/busy" }],
        attention: [],
      },
    },
  ],
  next: "Read a project before working on it.",
};

const oneProject = {
  now: [
    {
      kind: "your-person",
      what: "Approve publishing the launch post",
      call: null,
      link: "https://buffaloprojects.com/h/abc",
    },
    { kind: "urgent", what: "No site connected", points: 12, call: null },
  ],
  brief: "",
  record: {
    project: { id: "busy-one", name: "Busy one", line: "Ships every day." },
    state: {
      stage: "live",
      sources: [{ kind: "repo", label: "you/busy" }],
      nextStage: {
        to: "used",
        items: [{ label: "A count of users", done: false }],
      },
    },
    measures: {
      focus: "Worked 6 of the last 14 days.",
      weekEvents: [0, 0, 1, 2, 3, 0, 0, 1, 4, 2, 5, 7],
      health: { score: 41.6, weeks: [null, null, 20, 30, 41] },
    },
  },
};

const teamRow = (
  id: string,
  name: string,
  quiet: boolean,
  score: number,
  owner: string | null,
) => ({
  project: { id, name, line: "", status: "active" },
  focus: quiet ? "No progress in 30 days." : "Worked 5 of the last 28 days.",
  quiet,
  stage: "building",
  health: { score, urgent: [{ fact: `${name} has no site`, points: 20 }] },
  weekDays: [0, 1, 2, 0, 3, 4, 0, 0, 1, 2, 5, 3],
  cells: {
    owner: owner
      ? {
          kind: "value",
          value: owner,
          by: { kind: "agent", name: "Jacob", label: "Claude (signed in)" },
          at: "2026-12-14T00:00:00.000Z",
        }
      : null,
    days: { kind: "formula", value: 12 },
  },
});

const team = {
  team: { id: "t1", name: "469 Franklin", role: "owner" },
  people: [{ name: "Jacob" }, { name: "Maya" }],
  columns: [
    { id: "owner", name: "Owner", kind: "value", valueType: "text" },
    { id: "days", name: "Days", kind: "formula", formula: "daysWorked" },
  ],
  groupings: [{ id: "g1", name: "By owner" }],
  rows: [
    teamRow("busy-one", "Busy one", false, 42, "Maya"),
    teamRow("quiet-one", "Quiet one", true, 8, null),
  ],
  readings: {
    reallyWorkedOn: 1.4,
    teamWeekDays: [1, 2, 3, 0, 4, 5, 2, 1, 0, 3, 6, 4],
  },
  view: null,
  open: [{ projectId: "busy-one" }, { projectId: "busy-one" }],
};

type Respond = (request: Message) => CallToolResult;

async function host(
  initial: CallToolResult,
  first: Respond = () => asText(oneProject),
) {
  const sent: Message[] = [];
  let respond = first;
  const dom = new JSDOM(projectsCardHtml, {
    url: "https://widget.example.com",
    runScripts: "dangerously",
    pretendToBeVisual: true,
    beforeParse(window) {
      Object.defineProperty(window, "ResizeObserver", {
        value: class {
          observe() {}
          disconnect() {}
        },
      });
      window.postMessage = (message: Message) => {
        sent.push(message);
        const deliver = <T>(data: T) =>
          window.dispatchEvent(
            new window.MessageEvent("message", { data, source: window }),
          );
        if (message.method === "ui/initialize" && "id" in message) {
          queueMicrotask(() =>
            deliver({
              jsonrpc: "2.0",
              id: message.id,
              result: {
                protocolVersion: message.params?.["protocolVersion"],
                hostInfo: { name: "fixture-host", version: "1.0.0" },
                hostCapabilities: {},
                hostContext: { theme: "dark" },
              },
            }),
          );
        }
        if (message.method === "ui/notifications/initialized") {
          queueMicrotask(() =>
            deliver({
              jsonrpc: "2.0",
              method: "ui/notifications/tool-result",
              params: initial,
            }),
          );
        }
        if (message.method === "tools/call" && "id" in message) {
          queueMicrotask(() =>
            deliver({
              jsonrpc: "2.0",
              id: message.id,
              result: respond(message),
            }),
          );
        }
      };
    },
  });
  windows.push(dom);
  return {
    dom,
    sent,
    respond: (callback: typeof respond) => {
      respond = callback;
    },
  };
}

const textOf = (dom: JSDOM) =>
  `${dom.window.document.querySelector(".wrap")?.textContent ?? ""}`;

describe("Your projects card through the standard host bridge", () => {
  it("lists projects busiest first, with Stage and the one fact that matters", async () => {
    const { dom } = await host(asText(portfolio));
    await vi.waitFor(() => expect(textOf(dom)).toContain("Your projects"));
    const rows = [...dom.window.document.querySelectorAll(".row")];
    expect(rows.map((row) => row.querySelector(".title")?.textContent)).toEqual(
      ["Busy one", "Quiet one"],
    );
    expect(rows[0]!.textContent).toContain("live");
    expect(rows[0]!.textContent).toContain("Moved on 5 of the last 14 days");
    expect(rows[1]!.textContent).toMatch(/Quiet since/u);
    expect(textOf(dom)).toContain("2 projects · 1 moved in two weeks · 1 live");
    expect(dom.window.document.documentElement.dataset["theme"]).toBe("dark");
  });

  it("opens a project by asking the host for buffalo.project, then goes back", async () => {
    const { dom, sent } = await host(asText(portfolio));
    await vi.waitFor(() =>
      expect(dom.window.document.querySelectorAll(".row")).toHaveLength(2),
    );
    dom.window.document.querySelector<HTMLButtonElement>(".row")!.click();
    await vi.waitFor(() => expect(textOf(dom)).toContain("Approve publishing"));
    const call = sent.find((message) => message.method === "tools/call");
    expect(call?.params).toMatchObject({
      name: "buffalo.project",
      arguments: { projectId: "busy-one" },
    });
    expect(textOf(dom)).toContain("42");
    expect(textOf(dom)).toContain("Worked 6 of the last 14 days.");
    expect(textOf(dom)).toContain("To reach used");
    expect(textOf(dom)).toContain("−12 health");
    dom.window.document.querySelector<HTMLButtonElement>(".back")!.click();
    expect(dom.window.document.querySelectorAll(".row")).toHaveLength(2);
  });

  it("draws one project when the agent read one, reading its JSON after the summary line", async () => {
    const { dom } = await host(
      asText(oneProject, "Now: 1 waits on your person."),
    );
    await vi.waitFor(() => expect(textOf(dom)).toContain("Busy one"));
    expect(dom.window.document.querySelector(".back")).toBeNull();
    expect(textOf(dom)).toContain("Sources");
  });

  it("shows the busiest eight first and the rest on Show all", async () => {
    const many = {
      projects: Array.from({ length: 11 }, (_, index) => ({
        project: { id: `p${index}`, name: `Project ${index}`, line: "" },
        state: { stage: "building", activity: Array(14).fill(index % 2) },
      })),
    };
    const { dom } = await host(asText(many));
    await vi.waitFor(() =>
      expect(dom.window.document.querySelectorAll(".row")).toHaveLength(8),
    );
    const more = dom.window.document.querySelector<HTMLButtonElement>(".more")!;
    expect(more.textContent).toBe("Show all 11");
    more.click();
    expect(dom.window.document.querySelectorAll(".row")).toHaveLength(11);
    expect(dom.window.document.querySelector(".more")).toBeNull();
  });

  it("draws a team as a standup, with its columns and the handoffs waiting", async () => {
    const { dom, sent } = await host(asText(team));
    await vi.waitFor(() =>
      expect(dom.window.document.querySelector(".waiting")?.textContent).toBe(
        "2 handoffs waiting",
      ),
    );
    // One buffalo.team read carries the open handoffs: the card calls nothing else.
    expect(
      sent.filter((message) => message.method === "tools/call"),
    ).toHaveLength(0);
    expect(textOf(dom)).toContain("2 people · 2 projects · 1 quiet");
    expect(textOf(dom)).toContain("1.4");
    const rows = [...dom.window.document.querySelectorAll(".item")];
    expect(rows[0]!.textContent).toContain("Busy one has no site");
    expect(rows[0]!.textContent).toContain("42health");
    expect(textOf(dom)).toContain("Seen only by this team.");
    expect(rows[0]!.textContent).toContain("OwnerMaya");
    expect(rows[0]!.textContent).toContain("Days12");
    expect(rows[1]!.textContent).toContain("No progress in 30 days.");
    expect(
      rows[0]!.querySelector(".cell.editable")!.getAttribute("aria-label"),
    ).toBe("Owner: Maya, written by Claude (signed in). Edit");
  });

  it("writes a value column in place with buffalo.column, then reads the table again", async () => {
    const { dom, sent } = await host(asText(team), (message) => {
      const name = message.params?.["name"];
      if (name === "buffalo.column") {
        return asText({ ok: true });
      }
      if (name === "buffalo.team") {
        return asText({
          ...team,
          rows: [
            teamRow("busy-one", "Busy one", false, 42, "Sam"),
            team.rows[1],
          ],
        });
      }
      return asText({ counts: {} });
    });
    await vi.waitFor(() =>
      expect(
        dom.window.document.querySelectorAll(".cell.editable"),
      ).toHaveLength(2),
    );
    dom.window.document
      .querySelector<HTMLButtonElement>(".cell.editable")!
      .click();
    const input =
      dom.window.document.querySelector<HTMLInputElement>(".cell-edit input")!;
    expect(input.value).toBe("Maya");
    input.value = "Sam";
    dom.window.document
      .querySelector<HTMLFormElement>(".cell-edit")!
      .dispatchEvent(new dom.window.Event("submit", { cancelable: true }));
    await vi.waitFor(() => expect(textOf(dom)).toContain("OwnerSam"));
    const write = sent.find(
      (message) =>
        message.method === "tools/call" &&
        message.params?.["name"] === "buffalo.column",
    );
    expect(write?.params?.["arguments"]).toEqual({
      teamId: "t1",
      columnId: "owner",
      projectId: "busy-one",
      value: "Sam",
    });
  });

  it("switches saved views through buffalo.team and opens a project with Back to the team", async () => {
    const { dom, sent } = await host(asText(team), (message) => {
      const name = message.params?.["name"];
      if (name === "buffalo.team") {
        return asText({
          ...team,
          view: {
            groupingId: "g1",
            groups: [
              { group: "Maya", projectIds: ["busy-one"] },
              { group: null, projectIds: ["quiet-one"] },
            ],
          },
        });
      }
      if (name === "buffalo.project") {
        return asText(oneProject);
      }
      return asText(oneProject);
    });
    await vi.waitFor(() => expect(textOf(dom)).toContain("2 handoffs waiting"));
    dom.window.document
      .querySelectorAll<HTMLButtonElement>(".view")[1]!
      .click();
    await vi.waitFor(() => expect(textOf(dom)).toContain("No value"));
    // The re-read team carries its own open handoffs.
    expect(textOf(dom)).toContain("2 handoffs waiting");
    expect(
      sent.some(
        (message) =>
          message.method === "tools/call" &&
          message.params?.["name"] === "buffalo.team" &&
          JSON.stringify(message.params?.["arguments"]) ===
            JSON.stringify({ teamId: "t1", grouping: "g1" }),
      ),
    ).toBe(true);
    dom.window.document.querySelector<HTMLButtonElement>(".row")!.click();
    await vi.waitFor(() => expect(textOf(dom)).toContain("Approve publishing"));
    const back = dom.window.document.querySelector<HTMLButtonElement>(".back")!;
    expect(back.textContent).toBe("469 Franklin");
    back.click();
    expect(textOf(dom)).toContain("No value");
  });

  it("lists teams and opens one", async () => {
    const { dom } = await host(
      asText({ teams: [{ id: "t1", name: "469 Franklin", role: "owner" }] }),
      (message) =>
        message.params?.["name"] === "buffalo.team"
          ? asText(team)
          : asText({ counts: {} }),
    );
    await vi.waitFor(() => expect(textOf(dom)).toContain("Your teams"));
    expect(textOf(dom)).toContain("You own it");
    dom.window.document.querySelector<HTMLButtonElement>(".row")!.click();
    await vi.waitFor(() =>
      expect(textOf(dom)).toContain("2 people · 2 projects"),
    );
    expect(dom.window.document.querySelector(".back")?.textContent).toBe(
      "Your teams",
    );
  });

  it("says so instead of drawing a failed read", async () => {
    const { dom } = await host({
      isError: true,
      content: [{ type: "text", text: "This key cannot read projects." }],
    });
    await vi.waitFor(() =>
      expect(textOf(dom)).toContain("Your agent's read didn't go through."),
    );
  });

  it("shows where projects come from when there are none", async () => {
    const { dom } = await host(asText({ projects: [], next: "" }));
    await vi.waitFor(() => expect(textOf(dom)).toContain("None yet"));
    expect(
      dom.window.document.querySelector<HTMLAnchorElement>(".button")!.href,
    ).toBe("https://buffaloprojects.com/projects");
  });
});
