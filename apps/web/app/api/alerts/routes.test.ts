// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import * as confirmRoute from "./confirm/[token]/route";
import { POST as signup } from "./email/route";
import * as manageRoute from "./manage/[token]/route";

import {
  EMAIL_SUBSCRIPTIONS_COLLECTION,
  type EmailSubscription,
} from "@/alerts/emailSubscriptions";
import { adminDb } from "@/services/firebaseAdmin";
import { getSiteUrl } from "@/utils/env";

/**
 * The three production routes end to end, on their real wiring: the sign-up
 * switch, the limiter buckets, the local interpreter, the Firestore store
 * (backed here by an in-memory collection) and Resend (a stubbed fetch).
 */

interface StoredRef {
  id: string;
}

const docs = new Map<string, EmailSubscription>();
const resendBodies: string[] = [];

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

interface SignupBody {
  email: string;
  query: string;
  layers: string[];
  frequency?: "daily" | "weekly";
}

function signupRequest(body: SignupBody) {
  return new Request(`${site()}/api/alerts/email`, {
    method: "POST",
    headers: { origin: site(), "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

const params = (token: string) => ({ params: Promise.resolve({ token }) });

function linkIn(text: string, path: string): string {
  const match = new RegExp(`/api/alerts/${path}/([^\\s"<>\\\\]+)`, "u").exec(
    text,
  );
  expect(match).not.toBeNull();
  return decodeURIComponent(match?.[1] ?? "");
}

beforeEach(() => {
  docs.clear();
  resendBodies.length = 0;
  fakeFirestore();
  vi.stubEnv("ALERT_EMAIL_SIGNUP_ENABLED", "1");
  vi.stubEnv("UNSUBSCRIBE_SECRET", "routes-test-secret");
  vi.stubEnv("RESEND_API_KEY", "re_test");
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init: RequestInit) => {
      if (!String(url).startsWith("https://api.resend.com/")) {
        // Anything else (a configured shared limiter) is unreachable here.
        return new Response("unavailable", { status: 503 });
      }
      resendBodies.push(String(init.body));
      return new Response("{}", { status: 200 });
    }),
  );
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(adminDb, "collection");
  Reflect.deleteProperty(adminDb, "runTransaction");
});

describe("email-only alert routes", () => {
  it("stay off without a mail provider, and refuse other origins", async () => {
    vi.stubEnv("RESEND_API_KEY", "");
    vi.stubEnv("SMTP_USER", "");
    vi.stubEnv("SMTP_PASS", "");
    const off = await signup(
      signupRequest({
        email: "a@example.com",
        query: "welding",
        layers: ["job"],
      }),
    );
    expect(off.status).toBe(503);

    const foreign = await signup(
      new Request(`${site()}/api/alerts/email`, {
        method: "POST",
        headers: { origin: "https://evil.example" },
        body: "{}",
      }),
    );
    expect(foreign.status).toBe(403);
    expect(docs.size).toBe(0);
  });

  it("sign up, confirm, manage: one pending search, one Resend email, then active", async () => {
    const response = await signup(
      signupRequest({
        email: "reader@example.com",
        query: "welding apprenticeship",
        layers: ["job"],
        frequency: "daily",
      }),
    );
    expect(response.status).toBe(202);
    expect(docs.size).toBe(1);
    // The document id is a keyed hash, never the address.
    expect([...docs.keys()][0]).not.toContain("reader");
    expect(resendBodies).toHaveLength(1);
    const email = resendBodies[0] ?? "";
    expect(email).toContain("reader@example.com");

    const confirmToken = linkIn(email, "confirm");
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

    const manageToken = linkIn(email, "manage");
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
      frequency: "weekly",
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
      '"frequency":"weekly"',
    );
  });
});
