import { beforeEach, expect, it, vi } from "vitest";

import type { PublicSearchResponse } from "@/map/searchContract";

const mocks = vi.hoisted(() => ({
  add: vi.fn(async () => ({ id: "signal-1" })),
  after: vi.fn((task: () => Promise<unknown>) => void task()),
  configured: vi.fn(() => true),
}));
vi.mock("next/server", () => ({ after: mocks.after }));
vi.mock("@/services/firebaseAdmin", () => ({
  adminDb: { collection: () => ({ add: mocks.add }) },
  isFirebaseAdminConfigured: mocks.configured,
}));

const { recordSearchDemand } = await import("./record");
const { buildLocalSearchIntent, intentFilters } =
  await import("@/map/publicSearch");

const intent = buildLocalSearchIntent("maker events for jane doe");
const search = {
  response: {
    query: intent.query,
    goal: intent.goal,
    layers: ["event" as const],
    mode: "local" as const,
    interpretation: "",
    criteria: intent.criteria,
    filters: intentFilters(intent),
    clarification: null,
    results: [{ kind: "event", id: "event:maker" }],
  } as unknown as PublicSearchResponse,
  items: [],
};
const request = (headers: Record<string, string> = {}) =>
  new Request("http://localhost/api/map/search", { method: "POST", headers });

beforeEach(() => {
  vi.clearAllMocks();
  mocks.configured.mockReturnValue(true);
});

it("writes the typed signal after the response, without the raw query", async () => {
  recordSearchDemand(request({ "user-agent": "Firefox" }), search);
  await vi.waitFor(() => expect(mocks.add).toHaveBeenCalledOnce());
  expect(mocks.after).toHaveBeenCalledOnce();
  const [signal] = mocks.add.mock.calls[0] as unknown as [
    Record<string, unknown>,
  ];
  expect(signal).toMatchObject({
    layers: ["event"],
    requestedLayers: ["event"],
    resultCount: 1,
  });
  expect(JSON.stringify(signal)).not.toMatch(/jane|doe|firefox/iu);
});

it("records nothing under Global Privacy Control or without Firestore", () => {
  recordSearchDemand(request({ "Sec-GPC": "1" }), search);
  mocks.configured.mockReturnValue(false);
  recordSearchDemand(request(), search);
  expect(mocks.after).not.toHaveBeenCalled();
});

it("never throws into the search", () => {
  mocks.after.mockImplementationOnce(() => {
    throw new Error("outside a request scope");
  });
  expect(() => recordSearchDemand(request(), search)).not.toThrow();
});
