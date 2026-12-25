// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import * as manageRoute from "./manage/[token]/route";

import { createEmailSubscriberToken } from "@/alerts/unsubscribeToken";
import {
  EMAIL_SUBSCRIPTIONS_COLLECTION,
  type EmailSubscription,
} from "@/alerts/emailSubscriptions";
import { adminDb } from "@/services/firebaseAdmin";
import { pendingEmailSubscription } from "@/test/pendingEmailSubscription";
import { getSiteUrl } from "@/lib/siteOrigin";

/**
 * The legacy manage route end to end, on their real wiring and
 * the Firestore store (backed here by an in-memory collection). Sign-up moved
 * to the email door; links already mailed keep working.
 */

interface StoredRef {
  id: string;
}

const docs = new Map<string, EmailSubscription>();

function fakeFirestore() {
  const read = (ref: StoredRef) => ({ data: () => docs.get(ref.id) });
  const collection = vi.fn((name: string) => {
    expect(name).toBe(EMAIL_SUBSCRIPTIONS_COLLECTION);
    return { doc: (id: string) => ({ id, get: async () => read({ id }) }) };
  });
  const runTransaction = vi.fn(
    async (
      work: (transaction: {
        get: (
          ref: StoredRef,
        ) => Promise<{ data: () => EmailSubscription | undefined }>;
        set: (ref: StoredRef, value: EmailSubscription) => void;
      }) => Promise<void>,
    ) =>
      work({
        get: async (ref) => read(ref),
        set: (ref, value) => {
          docs.set(ref.id, value);
        },
      }),
  );
  Object.defineProperty(adminDb, "collection", {
    configurable: true,
    value: collection,
  });
  Object.defineProperty(adminDb, "runTransaction", {
    configurable: true,
    value: runTransaction,
  });
}

const site = () => new URL(getSiteUrl()).origin;

const params = (token: string) => ({ params: Promise.resolve({ token }) });

beforeEach(() => {
  docs.clear();
  fakeFirestore();
  vi.stubEnv("UNSUBSCRIBE_SECRET", "routes-test-secret");
});

afterEach(() => {
  vi.unstubAllEnvs();
  Reflect.deleteProperty(adminDb, "collection");
  Reflect.deleteProperty(adminDb, "runTransaction");
});

describe("legacy email-only alert routes", () => {
  it("manage shows the search from a link already in an inbox, and takes its form", async () => {
    // Confirmed before the confirm route was retired.
    const pending = pendingEmailSubscription({
      queries: ["welding apprenticeship"],
    });
    docs.set("es_1", {
      ...pending,
      status: "active",
      searches: pending.searches.map((search) => ({
        ...search,
        confirmedAt: "2026-10-19T12:00:00.000Z",
      })),
    });
    const manageToken = createEmailSubscriberToken("es_1");
    const page = await manageRoute.GET(
      new Request(`${site()}/api/alerts/manage/link`),
      params(manageToken),
    );
    expect(page.status).toBe(200);
    const html = await page.text();
    expect(html).toContain("welding apprenticeship");
    expect(html).not.toContain("reader@example.com");

    // What the page's plain HTML form posts.
    const form = new URLSearchParams({
      action: "frequency",
      frequency: "daily",
    });
    const changed = await manageRoute.POST(
      new Request(`${site()}/api/alerts/manage/link`, {
        method: "POST",
        body: form,
      }),
      params(manageToken),
    );
    expect(changed.status).toBe(303);
    expect(JSON.stringify([...docs.values()][0])).toContain(
      '"frequency":"daily"',
    );
  });
});
