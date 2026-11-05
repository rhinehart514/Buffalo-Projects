import { CONFIRM_TOKEN_MAX_AGE_SECONDS } from "@/alerts/confirmationLifetime";
// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { createConfirmHandlers } from "./handler";

import {
  confirmSearch,
  requestSignup,
  type EmailSubscription,
} from "@/alerts/emailSubscriptions";
import { createConfirmToken } from "@/alerts/unsubscribeToken";
import { buildLocalSearchIntent } from "@/map/publicSearch";

const NOW = new Date("2026-10-19T12:00:00.000Z");

function setup(now = NOW) {
  const pending = requestSignup(
    null,
    {
      email: "reader@example.com",
      query: "nurse <jobs>",
      intent: buildLocalSearchIntent("nurse jobs"),
      mode: "local",
      layers: ["job"],
      frequency: "weekly",
      newSearchId: "s1",
    },
    NOW,
  ).next;
  const docs = new Map<string, EmailSubscription>();
  if (pending) {
    docs.set("es_1", pending);
  }
  const confirm = vi.fn(
    async (id: string, searchId: string, issuedAtMs: number, when: Date) => {
      const { next, outcome } = confirmSearch(
        docs.get(id) ?? null,
        searchId,
        issuedAtMs,
        when,
      );
      if (next) {
        docs.set(id, next);
      }
      return outcome;
    },
  );
  const handlers = createConfirmHandlers({
    store: { read: async (id) => docs.get(id) ?? null, confirm },
    now: () => now,
  });
  return { ...handlers, docs, confirm };
}

const request = new Request("https://buffaloprojects.com/api/alerts/confirm");
const context = (token: string) => ({ params: Promise.resolve({ token }) });

beforeEach(() => vi.stubEnv("UNSUBSCRIBE_SECRET", "test-secret"));
afterEach(() => vi.unstubAllEnvs());

it("asks on GET without confirming, because scanners open links", async () => {
  const { GET, confirm, docs } = setup();
  const token = createConfirmToken("es_1", "s1", NOW.getTime());
  const response = await GET(request, context(token));
  expect(response.status).toBe(200);
  const html = await response.text();
  expect(html).toContain("Start these alerts?");
  expect(html).toContain("nurse &lt;jobs&gt;");
  expect(html).toContain(`action="/api/alerts/confirm/${token}"`);
  expect(confirm).not.toHaveBeenCalled();
  expect(docs.get("es_1")?.status).toBe("pending");
});

it("activates the search on POST and links to the manage page", async () => {
  const { POST, docs } = setup();
  const token = createConfirmToken("es_1", "s1", NOW.getTime());
  const response = await POST(request, context(token));
  expect(response.status).toBe(200);
  const html = await response.text();
  expect(html).toContain("Alerts are on");
  expect(html).toContain("/api/alerts/manage/es_1.");
  expect(docs.get("es_1")?.status).toBe("active");
});

it("refuses expired and forged links without changing anything", async () => {
  const late = new Date(
    NOW.getTime() + (CONFIRM_TOKEN_MAX_AGE_SECONDS + 60) * 1000,
  );
  const expired = setup(late);
  const token = createConfirmToken("es_1", "s1", NOW.getTime());
  const response = await expired.POST(request, context(token));
  expect(response.status).toBe(400);
  expect(await response.text()).toContain("This link has expired");
  expect(expired.confirm).not.toHaveBeenCalled();

  const forged = setup();
  expect((await forged.POST(request, context(`${token}x`))).status).toBe(400);
  expect(forged.docs.get("es_1")?.status).toBe("pending");
});
