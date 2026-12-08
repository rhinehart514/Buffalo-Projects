// @vitest-environment jsdom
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
  it("uses only embedded published images, preserves attribution, and labels missing artwork honestly", async () => {
    const { dom } = await host(
      toolResult({
        events: [
          {
            ...fixtureEvent,
            imagePath: "/events/bpl-3d-printer-certification-2026.jpg",
            imageAlt: "Published printer class artwork",
            imageSourceUrl: "https://example.com/image-source",
          },
          {
            ...fixtureEvent,
            id: "unknown-image",
            imagePath: "https://tracker.example/image.png",
            imageAlt: "Untrusted photo",
          },
        ],
      }),
    );
    const images = [...dom.window.document.querySelectorAll("img")];
    expect(images).toHaveLength(2);
    expect(
      images.every((image) => image.src.startsWith("data:image/webp;base64,")),
    ).toBe(true);
    expect(images[0]!.alt).toBe("Published printer class artwork");
    expect(images[1]!.alt).toBe("Buffalo Projects city illustration");
    expect(dom.window.document.body.textContent).toContain("City illustration");
    expect(
      dom.window.document.querySelector(
        'a[href="https://example.com/image-source"]',
      ),
    ).not.toBeNull();
  });

  it("formats calendar dates without changing listed clock times and retains the original schedule", async () => {
    const raw = "2026-10-07 9:00 AM to 2:30 PM";
    const { dom } = await host(
      toolResult({ events: [{ ...fixtureEvent, dateOrCadence: raw }] }),
    );
    expect(dom.window.document.querySelector(".detail")!.textContent).toBe(
      "Wed, Oct 7, 2026 · 9:00 AM to 2:30 PM",
    );
    expect(
      dom.window.document.querySelector("details dl")!.textContent,
    ).toContain(raw);
    const malformed = await host(
      toolResult({
        events: [{ ...fixtureEvent, dateOrCadence: "2026-02-30 9:00 AM" }],
      }),
    );
    expect(
      malformed.dom.window.document.querySelector(".detail")!.textContent,
    ).toBe("2026-02-30 9:00 AM");
  });
  it("renders mixed real results, preserves unknown observations, and opens only clicked canonical links", async () => {
    const { dom, sent } = await host();
    const document = dom.window.document;
    expect(document.querySelectorAll(".result")).toHaveLength(2);
    expect(
      document.querySelector<HTMLDetailsElement>("#refine-search")!.open,
    ).toBe(false);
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
    expect(
      dom.window.document.querySelector(".result h2")!.textContent,
    ).toContain("<img");
    expect(dom.window.document.querySelector("img")).toBeNull();
    expect(dom.window.document.querySelector("a")).toBeNull();
    expect(dom.window.localStorage.length).toBe(0);
  });
  it("shows quoted posting pay when the legacy compensation projection is unknown, including subsequent searches", async () => {
    const job = {
      ...fixtureJob,
      compensation: { provenance: "unknown", display: null },
      facts: {
        pay: {
          value: {
            min: 120996,
            max: 181494,
            period: "year",
            currency: "USD",
          },
          quote: "Annual Range/Hourly Rate: $120,996.00 - $181,494.00",
          origin: "description",
        },
      },
    };
    const { dom, respond } = await host(toolResult({ jobs: [job] }));
    const document = dom.window.document;
    expect(document.querySelector(".result .detail")!.textContent).toBe(
      "$120,996–$181,494 per year",
    );
    expect(document.body.textContent).not.toContain("Pay not disclosed");
    respond(() =>
      toolResult({
        jobs: [
          {
            ...job,
            facts: {
              pay: {
                ...job.facts.pay,
                value: { ...job.facts.pay.value, min: 70000, max: 90000 },
                quote: "Buffalo, NY $70,000.00–$90,000.00 Annually",
              },
            },
          },
        ],
      }),
    );
    document
      .querySelector<HTMLFormElement>("form")!
      .dispatchEvent(new dom.window.Event("submit", { cancelable: true }));
    await vi.waitFor(() =>
      expect(document.querySelector(".result .detail")!.textContent).toBe(
        "$70,000–$90,000 per year",
      ),
    );
  });
  it.each([
    {
      min: 25.5,
      max: 30,
      period: "hour",
      currency: "CAD",
      expected: "CA$25.5–CA$30 per hour",
    },
    {
      min: 4000,
      max: null,
      period: "month",
      currency: "USD",
      expected: "From $4,000 per month",
    },
    {
      min: null,
      max: 1000,
      period: "week",
      currency: "USD",
      expected: "Up to $1,000 per week",
    },
    {
      min: 200,
      max: 200,
      period: "day",
      currency: "USD",
      expected: "$200 per day",
    },
  ])(
    "keeps source pay bounds and units: $expected",
    async ({ expected, ...value }) => {
      const { dom } = await host(
        toolResult({
          jobs: [
            {
              ...fixtureJob,
              facts: { pay: { value, quote: null, origin: "source-field" } },
            },
          ],
        }),
      );
      expect(
        dom.window.document.querySelector(".result .detail")!.textContent,
      ).toBe(expected);
    },
  );
  it("retains disclosed legacy pay and reports unknown rather than claiming the source omits pay", async () => {
    const { dom } = await host(
      toolResult({
        jobs: [
          fixtureJob,
          {
            ...fixtureJob,
            id: "unknown-pay",
            facts: { pay: null },
            compensation: { provenance: "unknown", display: null },
          },
          {
            ...fixtureJob,
            id: "estimated-pay",
            compensation: {
              provenance: "estimated",
              display: "$80,000 estimate",
            },
          },
        ],
      }),
    );
    expect(
      [...dom.window.document.querySelectorAll(".result .detail")].map(
        (element) => element.textContent,
      ),
    ).toEqual(["$60,000–$80,000 per year", "Pay unknown", "Pay unknown"]);
  });
  it("keeps a valid source-field fact usable when its currency code cannot be formatted", async () => {
    const { dom } = await host(
      toolResult({
        jobs: [
          {
            ...fixtureJob,
            facts: {
              pay: {
                value: { min: 25, max: 30, period: "hour", currency: "123" },
                quote: null,
                origin: "source-field",
              },
            },
          },
        ],
      }),
    );
    expect(
      dom.window.document.querySelector(".result .detail")!.textContent,
    ).toBe("Pay stated; currency unknown");
    expect(dom.window.document.querySelector(".result h2")!.textContent).toBe(
      "Fixture engineer",
    );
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
    const refinement =
      document.querySelector<HTMLDetailsElement>("#refine-search")!;
    expect(refinement.open).toBe(true);
    refinement.open = false;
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
    refinement.open = false;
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
    expect(refinement.open).toBe(true);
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
