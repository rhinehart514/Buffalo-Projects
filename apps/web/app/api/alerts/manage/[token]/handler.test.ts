// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { createManageHandlers } from "./handler";

import {
  confirmSearch,
  requestSignup,
  type EmailSubscription,
} from "@/alerts/emailSubscriptions";
import { createEmailSubscriberToken } from "@/alerts/unsubscribeToken";
import { buildLocalSearchIntent } from "@/map/publicSearch";

const NOW = new Date("2026-10-19T12:00:00.000Z");

function active(): EmailSubscription {
  const pending = requestSignup(
    null,
    {
      email: "reader@example.com",
      query: "nurse jobs",
      intent: buildLocalSearchIntent("nurse jobs"),
      mode: "local",
      layers: ["job"],
      frequency: "weekly",
      newSearchId: "s1",
    },
    NOW,
  ).next;
  const confirmed = confirmSearch(pending, "s1", NOW.getTime(), NOW).next;
  if (!confirmed) {
    throw new Error("expected a subscription");
  }
  return confirmed;
}

function setup(subscription: EmailSubscription | null = active()) {
  const store = {
    read: vi.fn(async () => subscription),
    removeSearch: vi.fn(async () => undefined),
    setFrequency: vi.fn(async () => undefined),
  };
  return { ...createManageHandlers({ store, now: () => NOW }), store };
}

const context = (token: string) => ({ params: Promise.resolve({ token }) });
const form = (fields: Record<string, string>) =>
  new Request("https://buffaloprojects.com/api/alerts/manage", {
    method: "POST",
    body: new URLSearchParams(fields),
  });

beforeEach(() => vi.stubEnv("UNSUBSCRIBE_SECRET", "test-secret"));
afterEach(() => vi.unstubAllEnvs());

it("lists searches and offers unsubscribe, without showing the address", async () => {
  const { GET } = setup();
  const token = createEmailSubscriberToken("es_1");
  const response = await GET(new Request("https://x"), context(token));
  expect(response.status).toBe(200);
  const html = await response.text();
  expect(html).toContain("“nurse jobs”");
  expect(html).toContain(`action="/api/alerts/unsubscribe/${token}"`);
  expect(html).not.toContain("reader@example.com");
});

it("removes a search and changes frequency on POST, then returns to the list", async () => {
  const { POST, store } = setup();
  const token = createEmailSubscriberToken("es_1");
  const removed = await POST(
    form({ action: "remove", search: "s1" }),
    context(token),
  );
  expect(removed.status).toBe(303);
  expect(store.removeSearch).toHaveBeenCalledWith("es_1", "s1", NOW);
  const changed = await POST(
    form({ action: "frequency", frequency: "daily" }),
    context(token),
  );
  expect(changed.status).toBe(303);
  expect(store.setFrequency).toHaveBeenCalledWith("es_1", "daily", NOW);
});

it("refuses forged tokens and unknown changes", async () => {
  const { GET, POST, store } = setup();
  expect(
    (await GET(new Request("https://x"), context("es_1.forged"))).status,
  ).toBe(400);
  const token = createEmailSubscriberToken("es_1");
  expect(
    (
      await POST(
        form({ action: "frequency", frequency: "hourly" }),
        context(token),
      )
    ).status,
  ).toBe(400);
  expect(store.setFrequency).not.toHaveBeenCalled();
});

it("says plainly when an address has no alerts", async () => {
  const { GET } = setup(null);
  const response = await GET(
    new Request("https://x"),
    context(createEmailSubscriberToken("es_1")),
  );
  expect(await response.text()).toContain("No alerts for this address");
});
