// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { createManageHandlers } from "./handler";

import {
  confirmSearch,
  EMAIL_SUBSCRIPTIONS_COLLECTION,
  requestSignup,
  type EmailSubscription,
} from "@/alerts/emailSubscriptions";
import { firestoreEmailAlertsStore } from "@/alerts/emailSubscriptionStore";
import { createFirestoreFixture } from "@/test/firestoreFixture";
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
  const fixture = createFirestoreFixture();
  if (subscription) {
    fixture.seed(`${EMAIL_SUBSCRIPTIONS_COLLECTION}/es_1`, subscription);
  }
  fixture.seed(`${EMAIL_SUBSCRIPTIONS_COLLECTION}/es_other`, active());
  const store = firestoreEmailAlertsStore(fixture.db);
  return { ...createManageHandlers({ store, now: () => NOW }), store, fixture };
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

it("persists frequency changes, then removes the last search and its address through the signed link", async () => {
  const { POST, GET, store } = setup();
  const token = createEmailSubscriberToken("es_1");
  const otherBefore = await store.read("es_other");
  const changed = await POST(
    form({ action: "frequency", frequency: "daily" }),
    context(token),
  );
  expect(changed.status).toBe(303);
  expect(changed.headers.get("location")).toContain(
    `/api/alerts/manage/${token}`,
  );
  expect(changed.headers.get("cache-control")).toBe("no-store");
  expect(await store.read("es_1")).toMatchObject({
    frequency: "daily",
    status: "active",
  });
  const updatedPage = await GET(new Request("https://x"), context(token));
  expect(await updatedPage.text()).toContain('value="daily" checked');

  const removed = await POST(
    form({ action: "remove", search: "s1" }),
    context(token),
  );
  expect(removed.status).toBe(303);
  expect(await store.read("es_1")).toMatchObject({
    email: null,
    searches: [],
    status: "unsubscribed",
  });
  expect(await store.read("es_other")).toEqual(otherBefore);
  const emptyPage = await GET(new Request("https://x"), context(token));
  expect(await emptyPage.text()).toContain("No alerts for this address");
});

it("refuses forged tokens and unknown changes", async () => {
  const { GET, POST, store, fixture } = setup();
  const before = await store.read("es_1");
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
  expect(await store.read("es_1")).toEqual(before);
  expect(fixture.updated).toEqual([]);
});

it("says plainly when an address has no alerts", async () => {
  const { GET } = setup(null);
  const response = await GET(
    new Request("https://x"),
    context(createEmailSubscriberToken("es_1")),
  );
  expect(await response.text()).toContain("No alerts for this address");
});
