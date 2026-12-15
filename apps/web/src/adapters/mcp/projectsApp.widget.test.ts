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

async function host(initial: CallToolResult) {
  const sent: Message[] = [];
  let respond: (request: Message) => CallToolResult = () => asText(oneProject);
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
