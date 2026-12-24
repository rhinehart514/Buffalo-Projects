import { observePublicMapSearch } from "./searchObservation";
import { beforeEach, expect, it, vi } from "vitest";

import { createDemandRecorder } from "./record";
import type { SearchDemandSignal } from "./contracts";

import { buildLocalSearchIntent, intentFilters } from "@/search/publicSearch";
import type { PublicSearchResponse } from "@/search/searchContract";

const FIREFOX =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:131.0) Gecko/20100101 Firefox/131.0";
const intent = buildLocalSearchIntent("maker events for jane doe");
const response: PublicSearchResponse = {
  query: intent.query,
  goal: intent.goal,
  layers: ["event"],
  mode: "local",
  interpretation: "",
  criteria: intent.criteria,
  filters: intentFilters(intent),
  clarification: null,
  results: [
    {
      kind: "event",
      id: "event:maker",
      title: "Maker event",
      organization: "Buffalo Projects",
      location: "Buffalo",
      date: null,
      when: null,
      image: null,
      detailPath: null,
      score: 80,
      relevance: null,
      checks: [],
    },
  ],
  relaxations: [],
};
const search = observePublicMapSearch(response, [], "ask");
const request = (headers: HeadersInit = { "user-agent": FIREFOX }) =>
  new Request("http://localhost/api/map/search", { method: "POST", headers });

const tasks: Array<() => Promise<void>> = [];
const signals: SearchDemandSignal[] = [];
const warn = vi.fn();
let configured = true;
let schedule = (task: () => Promise<void>) => {
  tasks.push(task);
};

function recorder() {
  return createDemandRecorder({
    configured: () => configured,
    schedule: (task) => schedule(task),
    write: async (signal) => {
      signals.push(signal);
    },
    warn,
  });
}

beforeEach(() => {
  tasks.length = 0;
  signals.length = 0;
  configured = true;
  schedule = (task) => {
    tasks.push(task);
  };
  warn.mockClear();
});

it("writes the typed signal, without the raw query", async () => {
  void recorder()(request(), search);
  expect(tasks).toHaveLength(1);
  expect(signals).toHaveLength(0);

  await tasks[0]?.();
  expect(signals).toHaveLength(1);
  expect(signals[0]).toMatchObject({
    layers: ["event"],
    requestedLayers: ["event"],
    resultCount: 1,
    surface: "ask",
  });
  expect(JSON.stringify(signals[0])).not.toMatch(/jane|doe|firefox/iu);
});

it("records a miss's redacted words, marked with where the search came from", async () => {
  void recorder()(
    request(),
    observePublicMapSearch(
      { ...response, query: "Welding near 14201", results: [] },
      [],
      "filter",
    ),
  );
  await tasks[0]?.();
  expect(signals[0]).toMatchObject({
    resultCount: 0,
    surface: "filter",
    zeroResultText: "welding near",
  });
});

it("records nothing under GPC, DNT, a declined analytics choice, for bots, or without Firestore", () => {
  const record = recorder();
  void record(request({ "user-agent": FIREFOX, "Sec-GPC": "1" }), search);
  void record(request({ "user-agent": FIREFOX, DNT: "1" }), search);
  void record(
    request({ "user-agent": FIREFOX, "x-analytics-consent": "denied" }),
    search,
  );
  void record(request({ "user-agent": "Googlebot/2.1" }), search);
  void record(request({}), search);
  configured = false;
  void record(request(), search);
  expect(tasks).toHaveLength(0);
});

it('counts a browser on App Hosting, where every user agent is "Google", by its fetch metadata', () => {
  const record = recorder();
  void record(request({ "user-agent": "Google" }), search);
  expect(tasks).toHaveLength(0);
  void record(
    request({ "user-agent": "Google", "sec-fetch-mode": "cors" }),
    search,
  );
  expect(tasks).toHaveLength(1);
});

it("never throws into the search", () => {
  schedule = () => {
    throw new Error("outside a request scope");
  };
  expect(() => recorder()(request(), search)).not.toThrow();
  expect(warn).toHaveBeenCalledWith("outside a request scope");
});

it("contains a deferred write failure after the response", async () => {
  const record = createDemandRecorder({
    configured: () => true,
    schedule: (task) => {
      tasks.push(task);
    },
    write: async () => {
      throw new Error("Firestore unavailable");
    },
    warn,
  });

  expect(() => record(request(), search)).not.toThrow();
  await expect(tasks[0]?.()).resolves.toBeUndefined();
  expect(warn).toHaveBeenCalledWith("Firestore unavailable");
});
