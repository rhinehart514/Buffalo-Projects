import { JSDOM } from "jsdom";
import type {
  CallToolResult,
  JSONRPCNotification,
  JSONRPCRequest,
} from "@modelcontextprotocol/sdk/types.js";
import { afterEach, describe, expect, it, vi } from "vitest";
import { discoveryCardHtml } from "./generated/discovery-card-html";

const windows: JSDOM[] = [];
afterEach(() => {
  windows.splice(0).forEach((dom) => dom.window.close());
});
const fixtureJob = {
  id: "job-fixture",
  title: "Fixture engineer",
  employer: "Fixture employer",
  checkedAt: null,
  freshness: "unknown",
  location: { display: "Buffalo, NY" },
  compensation: {
    provenance: "disclosed",
    display: "$60,000–$80,000 per year",
  },
  source: {
    organization: "Fixture employer",
    sourceUrl: "https://example.com/jobs",
  },
  applicationUrl: "https://example.com/jobs/fixture",
};
const fixtureEvent = {
  id: "event-fixture",
  name: "Fixture meetup",
  host: "Fixture organizer",
  venue: "Buffalo, NY",
  dateOrCadence: "Tuesday, 6–9 pm Eastern",
  checkedAt: null,
  sourceUrl: "https://example.com/events/fixture",
  detailUrl: "https://buffaloprojects.com/events/event-fixture",
};
const toolResult = <T>(structuredContent: T) => ({
  content: [],
  structuredContent,
});
type FixtureBridgeMessage = JSONRPCRequest | JSONRPCNotification;
type FixtureResult = Pick<CallToolResult, "content" | "structuredContent">;

async function host(
  initial: FixtureResult = toolResult({
    jobs: [fixtureJob],
    events: [fixtureEvent],
    unavailable: [],
  }),
) {
  const sent: FixtureBridgeMessage[] = [];
  let respond: (request: FixtureBridgeMessage) => CallToolResult | Error = () =>
    toolResult({
      jobs: [],
      pagination: { totalMatching: 0, nextCursor: null },
    });
  const dom = new JSDOM(discoveryCardHtml, {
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
      window.postMessage = (message: (typeof sent)[number]) => {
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
                hostContext: { theme: "light" },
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
          queueMicrotask(() => {
            const result = respond(message);
            deliver({
              jsonrpc: "2.0",
              id: message.id,
              ...(result instanceof Error
                ? { error: { code: -32603, message: result.message } }
                : { result }),
            });
          });
        }
        if (message.method === "ui/open-link" && "id" in message) {
          queueMicrotask(() =>
            deliver({ jsonrpc: "2.0", id: message.id, result: {} }),
          );
        }
      };
    },
  });
  windows.push(dom);
  await vi.waitFor(() =>
    expect(
      dom.window.document.querySelector<HTMLButtonElement>("#search")!.disabled,
    ).toBe(false),
  );
  return {
    dom,
    sent,
    respond: (callback: typeof respond) => {
      respond = callback;
    },
    notify: <T>(method: string, params: T) =>
      dom.window.dispatchEvent(
        new dom.window.MessageEvent("message", {
          source: dom.window,
          data: { jsonrpc: "2.0", method, params },
        }),
      ),
  };
}

describe("generated discovery App through the standard host bridge", () => {
  it("renders mixed real results, preserves unknown observations, and opens only clicked canonical links", async () => {
    const { dom, sent } = await host();
    const document = dom.window.document;
    expect(document.querySelectorAll(".result")).toHaveLength(2);
    expect(document.body.textContent).toContain("Checked: Unknown");
    expect(document.body.textContent).toContain("Tuesday, 6–9 pm Eastern");
    expect(
      sent.filter(
        (request) =>
          request.method === "tools/call" || request.method === "ui/open-link",
      ),
    ).toHaveLength(0);
    document
      .querySelector<HTMLAnchorElement>(
        'a[href="https://example.com/jobs/fixture"]',
      )!
      .click();
    await vi.waitFor(() =>
      expect(
        sent.find((request) => request.method === "ui/open-link")?.params,
      ).toEqual({ url: "https://example.com/jobs/fixture" }),
    );
  });
  it("escapes tool text and suppresses unsafe and credential-bearing URLs", async () => {
    const { dom } = await host(
      toolResult({
        jobs: [
          {
            ...fixtureJob,
            title: '<img src=x onerror="window.hacked=1">',
            applicationUrl: "javascript:alert(1)",
            source: {
              organization: "Source",
              sourceUrl: "https://user:secret@example.com/",
            },
          },
        ],
        events: [],
        unavailable: [],
      }),
    );
    expect(dom.window.document.querySelector("h2")!.textContent).toContain(
      "<img",
    );
    expect(dom.window.document.querySelector("img")).toBeNull();
    expect(dom.window.document.querySelector("a")).toBeNull();
    expect(dom.window.localStorage.length).toBe(0);
  });
  it("searches explicit criteria and pages through the host with those filters intact", async () => {
    const { dom, sent, respond } = await host();
    const document = dom.window.document;
    respond(() =>
      toolResult({
        jobs: [fixtureJob],
        pagination: { nextCursor: "opaque-cursor", totalMatching: 12 },
      }),
    );
    document.querySelector<HTMLInputElement>("#query")!.value = "engineer";
    document.querySelector<HTMLSelectElement>("#work-mode")!.value = "remote";
    document.querySelector<HTMLInputElement>("#pay-disclosed")!.checked = true;
    document
      .querySelector<HTMLFormElement>("form")!
      .dispatchEvent(new dom.window.Event("submit", { cancelable: true }));
    await vi.waitFor(() =>
      expect(document.querySelector<HTMLButtonElement>("#next")!.disabled).toBe(
        false,
      ),
    );
    expect(
      sent.find((request) => request.method === "tools/call")?.params,
    ).toMatchObject({
      name: "search_jobs",
      arguments: {
        query: "engineer",
        workMode: "remote",
        payDisclosed: true,
        limit: 5,
      },
    });
    document.querySelector<HTMLButtonElement>("#next")!.click();
    await vi.waitFor(() =>
      expect(
        sent.filter((request) => request.method === "tools/call"),
      ).toHaveLength(2),
    );
    expect(
      sent.filter((request) => request.method === "tools/call")[1]?.params,
    ).toMatchObject({
      name: "search_jobs",
      arguments: {
        query: "engineer",
        workMode: "remote",
        payDisclosed: true,
        limit: 5,
        cursor: "opaque-cursor",
      },
    });
  });
  it("handles empty, unavailable, malformed, and failed results with recovery", async () => {
    const { dom, respond, notify } = await host(
      toolResult({
        jobs: [],
        events: [],
        unavailable: [{ kind: "job", id: "gone" }],
      }),
    );
    const document = dom.window.document;
    expect(document.body.textContent).toContain(
      "No current opportunities matched",
    );
    expect(document.body.textContent).toContain("no longer available");
    notify(
      "ui/notifications/tool-result",
      toolResult({ jobs: ["invalid-record"] }),
    );
    await vi.waitFor(() =>
      expect(document.querySelector("#status")!.textContent).toContain(
        "could not be displayed",
      ),
    );
    respond(() => new Error("fixture failure"));
    document
      .querySelector<HTMLFormElement>("form")!
      .dispatchEvent(new dom.window.Event("submit", { cancelable: true }));
    await vi.waitFor(() =>
      expect(document.querySelector("#status")!.textContent).toContain(
        "Search could not finish",
      ),
    );
    expect(document.querySelector<HTMLButtonElement>("#search")!.disabled).toBe(
      false,
    );
  });
  it("uses content JSON as fallback and pages Events with dates and organizer", async () => {
    const { dom, sent, respond } = await host({
      content: [
        {
          type: "text",
          text: JSON.stringify({
            events: [fixtureEvent],
            pagination: { nextOffset: 5, totalMatching: 8 },
          }),
        },
      ],
    });
    const document = dom.window.document;
    const kind = document.querySelector<HTMLSelectElement>("#kind")!;
    kind.value = "events";
    kind.dispatchEvent(new dom.window.Event("change"));
    document.querySelector<HTMLInputElement>("#from")!.value = "2026-10-06";
    document.querySelector<HTMLInputElement>("#to")!.value = "2026-10-30";
    document.querySelector<HTMLInputElement>("#host")!.value =
      "Fixture organizer";
    respond(() =>
      toolResult({
        events: [{ ...fixtureEvent, checkedAt: "2026-10-06T12:00:00Z" }],
        pagination: { nextOffset: 5, totalMatching: 8 },
        coverage: {
          checkedAt: "2026-10-06T12:00:00Z",
          generatedAt: "2026-10-06T12:00:00Z",
        },
      }),
    );
    document
      .querySelector<HTMLFormElement>("form")!
      .dispatchEvent(new dom.window.Event("submit", { cancelable: true }));
    await vi.waitFor(() =>
      expect(document.querySelector<HTMLButtonElement>("#next")!.disabled).toBe(
        false,
      ),
    );
    document.querySelector<HTMLButtonElement>("#next")!.click();
    await vi.waitFor(() =>
      expect(
        sent.filter((request) => request.method === "tools/call"),
      ).toHaveLength(2),
    );
    expect(
      sent.filter((request) => request.method === "tools/call")[1]?.params,
    ).toMatchObject({
      name: "search_events",
      arguments: {
        from: "2026-10-06",
        to: "2026-10-30",
        host: "Fixture organizer",
        limit: 5,
        offset: 5,
      },
    });
    expect(document.querySelector(".result")!.textContent).toContain(
      "Checked: Unknown",
    );
    expect(document.querySelector("#coverage")!.textContent).toContain(
      "Index generated: 2026-10-06T12:00:00Z",
    );
    expect(document.body.textContent).not.toContain("Source check:");
  });
});
