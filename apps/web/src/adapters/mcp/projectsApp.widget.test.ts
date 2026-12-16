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

const hourAgo = new Date(Date.now() - 3_600_000).toISOString();
const claude = { kind: "agent", keyId: "k1", holderId: "u1", label: "Claude" };
const person = (id: string) => ({ kind: "person", id });
const handoff = <T>(over: T) => ({
  id: "h1",
  projectId: "busy-one",
  projectName: "Busy one",
  ask: "Draft the launch post",
  detail: null,
  url: null,
  needsPerson: true,
  from: person("u2"),
  to: claude,
  state: "working",
  stateWords: "Working",
  lastMove: { state: "working", at: hourAgo, by: claude, message: null },
  moves: 2,
  artifacts: [],
  consent: null,
  turn: "yours",
  next: "When it is ready, ask a person to approve the last step.",
  link: "https://buffaloprojects.com/h/h1",
  createdAt: hourAgo,
  updatedAt: hourAgo,
  ...over,
});
const inbox = {
  waiting: [handoff({})],
  asked: [
    handoff({
      id: "h3",
      ask: "Review the deck",
      from: claude,
      to: person("u2"),
      state: "submitted",
      stateWords: "Submitted",
      turn: "theirs",
    }),
  ],
  forYourPerson: [
    handoff({
      id: "h2",
      ask: "Publish the launch post",
      from: claude,
      state: "input-required",
      stateWords: "Needs a person",
      consent: {
        ask: "Publish it on the project's page",
        status: "pending",
        note: null,
      },
      link: "https://buffaloprojects.com/h/h2",
    }),
    handoff({
      id: "h4",
      ask: "Pick the logo",
      from: person("u1"),
      to: person("u2"),
      state: "input-required",
      stateWords: "Needs a person",
      lastMove: {
        state: "input-required",
        at: hourAgo,
        by: person("u2"),
        message: "Blue or green?",
      },
    }),
  ],
  counts: { "busy-one": 1 },
  total: 1,
  changed: null,
  cursor: "2026-12-15T22:00:00.000Z",
  people: { u1: { name: "Jacob" }, u2: { name: "Maya" } },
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
                hostCapabilities: { message: { text: {} } },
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
        if (message.method === "ui/message" && "id" in message) {
          queueMicrotask(() =>
            deliver({ jsonrpc: "2.0", id: message.id, result: {} }),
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

  it("draws handoffs as an inbox: what needs you, your agent's move, what you wait on", async () => {
    const { dom } = await host(asText(inbox, "Your move (1)"));
    await vi.waitFor(() => expect(textOf(dom)).toContain("Needs you · 2"));
    expect(textOf(dom)).toContain(
      "2 need you · 1 for your agent · 1 you're waiting on",
    );
    expect(textOf(dom)).toContain("Maya → Claude (Jacob's agent)");
    expect(textOf(dom)).toContain("“Blue or green?” · Maya, 1h ago");
    const approve = [
      ...dom.window.document.querySelectorAll<HTMLAnchorElement>("a.button"),
    ].find((anchor) => anchor.textContent === "Review and approve");
    // Approving stays a signed-in person's act, on the handoff's page.
    expect(approve?.href).toBe("https://buffaloprojects.com/h/h2");
    expect(textOf(dom)).toContain("Only you approve, on Buffalo Projects.");
    expect(textOf(dom)).toContain("You're waiting on · 1");
  });

  it("answers a question its person asked in place, then reads the inbox again", async () => {
    const { dom, sent } = await host(asText(inbox), () => asText(inbox));
    await vi.waitFor(() => expect(textOf(dom)).toContain("Pick the logo"));
    const answer = [
      ...dom.window.document.querySelectorAll<HTMLButtonElement>("button"),
    ].find((button) => button.textContent === "Answer")!;
    answer.click();
    const field =
      dom.window.document.querySelector<HTMLTextAreaElement>(
        ".answer textarea",
      )!;
    field.value = "Green";
    dom.window.document
      .querySelector<HTMLButtonElement>(".answer .save")!
      .click();
    await vi.waitFor(() =>
      expect(textOf(dom)).toContain("Sent. It's back with Maya."),
    );
    const calls = sent.filter((message) => message.method === "tools/call");
    expect(calls[0]?.params).toMatchObject({
      name: "buffalo.handoff_state",
      arguments: {
        projectId: "busy-one",
        handoffId: "h4",
        state: "working",
        message: "Green",
      },
    });
    expect(calls[1]?.params).toMatchObject({
      name: "buffalo.handoffs",
      arguments: {},
    });
  });

  it("asks the agent in the chat to do its part", async () => {
    const { dom, sent } = await host(asText(inbox));
    await vi.waitFor(() =>
      expect(textOf(dom)).toContain("Ask your agent to do it"),
    );
    [...dom.window.document.querySelectorAll<HTMLButtonElement>("button")]
      .find((button) => button.textContent === "Ask your agent to do it")!
      .click();
    await vi.waitFor(() =>
      expect(textOf(dom)).toContain("Asked your agent to do it."),
    );
    const asked = sent.find((message) => message.method === "ui/message");
    expect(JSON.stringify(asked?.params)).toContain("handoff h1");
  });

  it("opens one handoff with its whole story, newest first, and goes back", async () => {
    const story = handoff({
      id: "h2",
      ask: "Publish the launch post",
      from: claude,
      state: "input-required",
      consent: {
        ask: "Publish it on the project's page",
        status: "pending",
        note: null,
      },
      artifacts: [{ url: "https://example.com/draft", name: "The draft" }],
      history: [
        {
          state: "submitted",
          at: hourAgo,
          by: person("u2"),
          message: "Can you draft it?",
        },
        {
          state: "input-required",
          at: hourAgo,
          by: claude,
          message: "Ready for your OK.",
        },
      ],
      people: { u1: { name: "Jacob" }, u2: { name: "Maya" } },
    });
    const { dom, sent } = await host(asText(inbox), () =>
      asText({ handoff: story }),
    );
    await vi.waitFor(() =>
      expect(textOf(dom)).toContain("Publish the launch post"),
    );
    dom.window.document
      .querySelector<HTMLButtonElement>('[data-handoff-id="h2"] .row')!
      .click();
    await vi.waitFor(() => expect(textOf(dom)).toContain("What happened"));
    expect(
      sent.some(
        (message) =>
          message.method === "tools/call" &&
          JSON.stringify(message.params?.["arguments"]) ===
            JSON.stringify({ handoffId: "h2" }),
      ),
    ).toBe(true);
    expect(textOf(dom)).toContain("Waiting for a person's OK");
    expect(textOf(dom)).toContain("The draft");
    const steps = [...dom.window.document.querySelectorAll(".story li")].map(
      (li) => li.textContent,
    );
    expect(steps[0]).toContain("Ready for your OK.");
    expect(steps[1]).toContain("Can you draft it?");
    const back = dom.window.document.querySelector<HTMLButtonElement>(".back")!;
    expect(back.textContent).toBe("Handoffs");
    back.click();
    expect(textOf(dom)).toContain("Needs you · 2");
  });

  it("hands off work from a project's page with buffalo.handoff", async () => {
    const created = handoff({
      id: "h9",
      ask: "Write the FAQ",
      from: claude,
      to: person("u2"),
      state: "submitted",
      turn: "theirs",
    });
    const { dom, sent } = await host(asText(oneProject), (message) => {
      const name = message.params?.["name"];
      if (name === "buffalo.handoff") {
        return asText({ handoff: created });
      }
      const args = JSON.stringify(message.params?.["arguments"]);
      if (args.includes("h9")) {
        return asText({
          handoff: {
            ...created,
            people: { u2: { name: "Maya" }, u1: { name: "Jacob" } },
          },
        });
      }
      return asText({
        handoffs: [],
        canHandTo: [
          {
            to: { kind: "person", id: "u2" },
            name: "Maya",
            role: "contributor",
            you: false,
          },
          {
            to: { kind: "agent", keyId: "k1" },
            name: "Claude",
            holder: "Jacob",
            you: true,
          },
        ],
        people: {},
      });
    });
    await vi.waitFor(() => expect(textOf(dom)).toContain("Handoffs"));
    [...dom.window.document.querySelectorAll<HTMLButtonElement>("button")]
      .find((button) => button.textContent === "Handoffs")!
      .click();
    await vi.waitFor(() =>
      expect(textOf(dom)).toContain("Handoffs on Busy one"),
    );
    expect(textOf(dom)).toContain("No handoffs on this project yet.");
    [...dom.window.document.querySelectorAll<HTMLButtonElement>("button")]
      .find((button) => button.textContent === "Hand off work")!
      .click();
    // The agent itself is not offered as who gets it.
    const people = [
      ...dom.window.document.querySelectorAll('[role="radio"]'),
    ].map((chip) => chip.textContent);
    expect(people).toEqual(["Maya"]);
    dom.window.document.querySelector<HTMLInputElement>(
      ".compose-form input",
    )!.value = "Write the FAQ";
    dom.window.document
      .querySelector<HTMLButtonElement>('[role="radio"]')!
      .click();
    dom.window.document
      .querySelector<HTMLButtonElement>(".compose-form .save")!
      .click();
    await vi.waitFor(() =>
      expect(textOf(dom)).toContain("Handed to Maya on Busy one."),
    );
    const create = sent.find(
      (message) =>
        message.method === "tools/call" &&
        message.params?.["name"] === "buffalo.handoff",
    );
    expect(create?.params?.["arguments"]).toMatchObject({
      projectId: "busy-one",
      ask: "Write the FAQ",
      to: { kind: "person", id: "u2" },
      needsPerson: false,
    });
    // The write's answer names no one: the card reads it again to say who.
    await vi.waitFor(() =>
      expect(textOf(dom)).toContain("Claude (Jacob's agent) → Maya"),
    );
    expect(dom.window.document.querySelector(".back")?.textContent).toBe(
      "Busy one handoffs",
    );
  });

  describe("bringing projects in from buffalo.onboard", () => {
    const pushed = new Date(Date.now() - 3 * 86_400_000).toISOString();
    const candidate = <T>(over: T) => ({
      clientId: "c1",
      name: "Tidepool",
      line: "Tide charts for anglers",
      repo: "maya/tidepool",
      site: null,
      pushedAt: pushed,
      status: "new",
      projectId: null,
      note: null,
      ...over,
    });
    const onboard = {
      candidates: [
        candidate({}),
        candidate({ clientId: "c2", name: "Rink", repo: "maya/rink" }),
        candidate({
          clientId: "c3",
          name: "Busy one",
          status: "yours",
          projectId: "busy-one",
        }),
        candidate({
          clientId: "c4",
          name: "Fork",
          status: "taken",
          note: "On someone else's project",
        }),
      ],
      projects: [{ id: "busy-one", name: "Busy one", team: null }],
      teams: [],
      wants: [],
      steps: [
        {
          id: "projects",
          done: false,
          says: "Pick which to bring in.",
          call: null,
        },
        { id: "team", done: false, says: "Start or join a team.", call: null },
      ],
      next: "Ask which to bring in.",
    };
    const calls = (sent: Message[], name: string) =>
      sent.filter(
        (message) =>
          message.method === "tools/call" && message.params?.["name"] === name,
      );
    const button = (dom: JSDOM, text: string) =>
      [
        ...dom.window.document.querySelectorAll<HTMLButtonElement>("button"),
      ].find((b) => b.textContent === text);

    it("lists what the agent found with nothing picked, then starts only what the person picks", async () => {
      const { dom, sent } = await host(asText(onboard), (message) => {
        const name = message.params?.["name"];
        if (name === "buffalo.start") {
          return asText({
            results: [
              {
                clientId: "c1",
                projectId: "p1",
                name: "Tidepool",
                line: "",
                started: true,
                sources: [],
              },
            ],
            remaining: [],
            next: "",
          });
        }
        return asText({
          ...onboard,
          candidates: onboard.candidates.map((c) =>
            c.clientId === "c1"
              ? { ...c, status: "yours", projectId: "p1" }
              : c,
          ),
          projects: [
            ...onboard.projects,
            { id: "p1", name: "Tidepool", team: null },
          ],
        });
      });
      await vi.waitFor(() =>
        expect(textOf(dom)).toContain("Bring your projects in"),
      );
      const boxes = [
        ...dom.window.document.querySelectorAll<HTMLInputElement>(
          ".picks input[type=checkbox]",
        ),
      ];
      expect(boxes).toHaveLength(2);
      expect(boxes.every((box) => !box.checked)).toBe(true);
      expect(textOf(dom)).toContain("Last worked 3d ago");
      expect(textOf(dom)).toContain("On someone else's project");
      expect(button(dom, "Start")?.disabled).toBe(true);
      boxes[0]!.click();
      expect(button(dom, "Start 1")?.disabled).toBe(false);
      button(dom, "Start 1")!.click();
      await vi.waitFor(() => expect(textOf(dom)).toContain("Started"));
      expect(calls(sent, "buffalo.start")[0]?.params?.["arguments"]).toEqual({
        projects: [
          {
            clientId: "c1",
            name: "Tidepool",
            line: "Tide charts for anglers",
            repo: "maya/tidepool",
          },
        ],
      });
      // Read again with the same candidates, so the card shows the record.
      await vi.waitFor(() =>
        expect(calls(sent, "buffalo.onboard")).toHaveLength(1),
      );
      const reread = JSON.stringify(
        calls(sent, "buffalo.onboard")[0]?.params?.["arguments"],
      );
      expect(
        [...reread.matchAll(/"clientId":"(\w+)"/gu)].map((match) => match[1]),
      ).toEqual(["c1", "c2", "c3", "c4"]);
      await vi.waitFor(() =>
        expect(
          dom.window.document.querySelectorAll(".picks input[type=checkbox]"),
        ).toHaveLength(1),
      );
      // The project just started is offered for a new team.
      expect(
        [...dom.window.document.querySelectorAll(".project-picks .check")].map(
          (label) => label.textContent,
        ),
      ).toEqual(["Busy one", "Tidepool"]);
    });

    it("offers the rest when a start runs out of time", async () => {
      const { dom, sent } = await host(asText(onboard), (message) => {
        const name = message.params?.["name"];
        if (name === "buffalo.start") {
          return calls(sent, "buffalo.start").length === 1
            ? asText({
                results: [
                  {
                    clientId: "c1",
                    projectId: "p1",
                    name: "Tidepool",
                    started: true,
                  },
                ],
                remaining: ["c2"],
                next: "",
              })
            : asText({
                results: [
                  {
                    clientId: "c2",
                    error: "That repo is on someone else's project.",
                  },
                ],
                remaining: [],
                next: "",
              });
        }
        return asText(onboard);
      });
      await vi.waitFor(() =>
        expect(
          dom.window.document.querySelectorAll(".picks input[type=checkbox]"),
        ).toHaveLength(2),
      );
      for (const box of dom.window.document.querySelectorAll<HTMLInputElement>(
        ".picks input[type=checkbox]",
      )) {
        box.click();
      }
      button(dom, "Start 2")!.click();
      await vi.waitFor(() =>
        expect(button(dom, "Finish the rest")).toBeTruthy(),
      );
      button(dom, "Finish the rest")!.click();
      await vi.waitFor(() =>
        expect(textOf(dom)).toContain(
          "That repo is on someone else's project.",
        ),
      );
      expect(calls(sent, "buffalo.start")[1]?.params?.["arguments"]).toEqual({
        projects: [
          {
            clientId: "c2",
            name: "Rink",
            line: "Tide charts for anglers",
            repo: "maya/rink",
          },
        ],
      });
    });

    it("opens a project that's already in", async () => {
      const { dom, sent } = await host(asText(onboard));
      await vi.waitFor(() =>
        expect(textOf(dom)).toContain("Already in Buffalo Projects"),
      );
      dom.window.document
        .querySelector<HTMLButtonElement>('[data-client-id="c3"] .row')!
        .click();
      await vi.waitFor(() => expect(textOf(dom)).toContain("To reach used"));
      expect(calls(sent, "buffalo.project")[0]?.params?.["arguments"]).toEqual({
        projectId: "busy-one",
      });
      dom.window.document.querySelector<HTMLButtonElement>(".back")!.click();
      expect(textOf(dom)).toContain("Bring your projects in");
    });

    it("starts a team with the projects picked, then shows where to say yes", async () => {
      const { dom, sent } = await host(asText(onboard), (message) =>
        message.params?.["name"] === "buffalo.team_ask"
          ? asText({
              asked: [
                {
                  projectId: "busy-one",
                  status: "asked",
                  link: "https://buffaloprojects.com/h/t9",
                  handoffId: "h9",
                  note: "",
                },
              ],
              team: null,
            })
          : asText(onboard),
      );
      await vi.waitFor(() => expect(textOf(dom)).toContain("Start a team"));
      expect(textOf(dom)).toContain("Join a team");
      expect(textOf(dom)).toContain(
        "Nothing changes until you say yes on Buffalo Projects.",
      );
      const form =
        dom.window.document.querySelector<HTMLFormElement>(".choice")!;
      form.querySelector<HTMLInputElement>(
        "input:not([type=checkbox])",
      )!.value = "Lake crew";
      const box = form.querySelector<HTMLInputElement>("input[type=checkbox]")!;
      expect(box.checked).toBe(false);
      box.click();
      form.dispatchEvent(new dom.window.Event("submit", { cancelable: true }));
      await vi.waitFor(() =>
        expect(textOf(dom)).toContain("Approve on Buffalo Projects"),
      );
      expect(calls(sent, "buffalo.team_ask")[0]?.params?.["arguments"]).toEqual(
        {
          kind: "start",
          name: "Lake crew",
          projectIds: ["busy-one"],
        },
      );
      expect(
        dom.window.document
          .querySelector<HTMLAnchorElement>(".approvals a")
          ?.getAttribute("href"),
      ).toBe("https://buffaloprojects.com/h/t9");
    });

    it("joins a team from a pasted link", async () => {
      const { dom, sent } = await host(asText(onboard), (message) =>
        message.params?.["name"] === "buffalo.team_ask"
          ? asText({
              join: {
                name: "Lake crew",
                on: false,
                link: "https://buffaloprojects.com/join/abc",
                note: "",
              },
            })
          : asText(onboard),
      );
      await vi.waitFor(() => expect(textOf(dom)).toContain("Join a team"));
      const form = [
        ...dom.window.document.querySelectorAll<HTMLFormElement>(".choice"),
      ][1]!;
      form.querySelector("input")!.value = "https://buffaloprojects.com/t/abc";
      form.dispatchEvent(new dom.window.Event("submit", { cancelable: true }));
      await vi.waitFor(() => expect(textOf(dom)).toContain("Join Lake crew"));
      expect(calls(sent, "buffalo.team_ask")[0]?.params?.["arguments"]).toEqual(
        {
          kind: "join",
          link: "https://buffaloprojects.com/t/abc",
        },
      );
    });

    it("asks to put projects in the team the person is on", async () => {
      const onTeam = {
        ...onboard,
        teams: [
          {
            id: "t1",
            name: "Lake crew",
            role: "member",
            link: "https://b/t/t1",
          },
        ],
      };
      const { dom, sent } = await host(asText(onTeam), (message) =>
        message.params?.["name"] === "buffalo.team_ask"
          ? asText({
              asked: [
                {
                  projectId: "busy-one",
                  status: "asked",
                  link: null,
                  handoffId: "h1",
                  note: "",
                },
              ],
              team: "https://buffaloprojects.com/teams/t1",
            })
          : asText(onTeam),
      );
      await vi.waitFor(() =>
        expect(textOf(dom)).toContain("You're on Lake crew."),
      );
      expect(textOf(dom)).not.toContain("Start a team");
      dom.window.document
        .querySelector<HTMLInputElement>(".project-picks input")!
        .click();
      button(dom, "Ask to put these in Lake crew")!.click();
      await vi.waitFor(() =>
        expect(textOf(dom)).toContain("Approve on Buffalo Projects"),
      );
      expect(calls(sent, "buffalo.team_ask")[0]?.params?.["arguments"]).toEqual(
        {
          kind: "put-in",
          teamId: "t1",
          projectIds: ["busy-one"],
        },
      );
    });
  });
});
