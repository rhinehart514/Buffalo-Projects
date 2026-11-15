// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import * as confirmRoute from "./confirm/[token]/route";
import * as manageRoute from "./manage/[token]/route";

import {
  createConfirmToken,
  createEmailSubscriberToken,
} from "@/alerts/unsubscribeToken";
import {
  EMAIL_SUBSCRIPTIONS_COLLECTION,
  type EmailSubscription,
} from "@/alerts/emailSubscriptions";
import { adminDb } from "@/services/firebaseAdmin";
import { pendingEmailSubscription } from "@/test/pendingEmailSubscription";
import { getSiteUrl } from "@/utils/env";

/**
 * The legacy confirm and manage routes end to end, on their real wiring and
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
  it("a confirmation link already in an inbox still works, then manage shows the search", async () => {
    docs.set(
      "es_1",
      pendingEmailSubscription({ queries: ["welding apprenticeship"] }),
    );
    const confirmToken = createConfirmToken("es_1", "s1", Date.now());
    const asked = await confirmRoute.GET(
      new Request(`${site()}/api/alerts/confirm/link`),
      params(confirmToken),
    );
    expect(asked.status).toBe(200);
    expect(await asked.text()).toContain("Start these alerts?");

    const confirmed = await confirmRoute.POST(
      new Request(`${site()}/api/alerts/confirm/link`, { method: "POST" }),
      params(confirmToken),
    );
    expect(confirmed.status).toBe(200);
    expect(JSON.stringify([...docs.values()][0])).toContain(
      '"status":"active"',
    );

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
