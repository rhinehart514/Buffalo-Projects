// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  CHECK_EMAIL,
  createEmailSignupHandler,
  type EmailSignupDependencies,
} from "./handler";

import {
  requestSignup,
  type EmailSubscription,
} from "@/alerts/emailSubscriptions";
import type { OutgoingEmail } from "@/services/mailer";
import {
  verifyConfirmToken,
  verifyEmailSubscriberToken,
} from "@/alerts/unsubscribeToken";
import { buildLocalSearchIntent } from "@/map/publicSearch";

const SITE = "https://buffaloprojects.com";
const NOW = new Date("2026-10-19T12:00:00.000Z");

function setup(overrides: Partial<EmailSignupDependencies> = {}) {
  const docs = new Map<string, EmailSubscription>();
  const sent: OutgoingEmail[] = [];
  let ids = 0;
  const deps: EmailSignupDependencies = {
    enabled: () => true,
    isTrustedOrigin: (request) => request.headers.get("origin") === SITE,
    identify: () => "ip:1.2.3.4",
    limit: vi.fn(async () => null),
    globalLimit: vi.fn(async () => null),
    store: {
      requestSignup: async (id, request, now) => {
        const { next, outcome } = requestSignup(
          docs.get(id) ?? null,
          request,
          now,
        );
        if (next) {
          docs.set(id, next);
        }
        return outcome;
      },
    },
    subscriberId: (email) =>
      `es_${email.trim().toLowerCase().replace(/\W/gu, "")}`,
    interpret: (query) => ({
      intent: buildLocalSearchIntent(query),
      mode: "local",
    }),
    newSearchId: () => `s${(ids += 1)}`,
    mailer: async () => ({ send: async (email) => void sent.push(email) }),
    site: () => SITE,
    now: () => NOW,
    ...overrides,
  };
  return { POST: createEmailSignupHandler(deps), deps, docs, sent };
}

function post(body: Record<string, string | string[]>, origin = SITE) {
  return new Request(`${SITE}/api/alerts/email`, {
    method: "POST",
    headers: { origin, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

const signup = {
  email: "Reader@Example.com",
  query: "nurse jobs",
  layers: ["job", "event"],
  frequency: "daily",
};

beforeEach(() => vi.stubEnv("UNSUBSCRIBE_SECRET", "test-secret"));
afterEach(() => vi.unstubAllEnvs());

describe("POST /api/alerts/email", () => {
  it("stores a pending search and mails one confirmation with one-click unsubscribe", async () => {
    const { POST, docs, sent } = setup();
    const response = await POST(post(signup));
    expect(response.status).toBe(202);
    await expect(response.json()).resolves.toEqual(CHECK_EMAIL);

    const stored = docs.get("es_readerexamplecom");
    expect(stored).toMatchObject({
      status: "pending",
      email: "reader@example.com",
      frequency: "daily",
      searches: [{ id: "s1", confirmedAt: null, layers: ["job"] }],
    });

    expect(sent).toHaveLength(1);
    const email = sent[0];
    expect(email?.to).toBe("Reader@Example.com");
    expect(email?.subject).toBe("Confirm your Buffalo Projects alert");
    expect(email?.headers["List-Unsubscribe-Post"]).toBe(
      "List-Unsubscribe=One-Click",
    );
    const unsubscribe = /<(.+)>/u.exec(
      email?.headers["List-Unsubscribe"] ?? "",
    )?.[1];
    expect(
      verifyEmailSubscriberToken(unsubscribe?.split("/").pop() ?? ""),
    ).toBe("es_readerexamplecom");
    const confirm = /Confirm to start: (\S+)/u.exec(email?.text ?? "")?.[1];
    expect(confirm?.startsWith(`${SITE}/api/alerts/confirm/`)).toBe(true);
    expect(
      verifyConfirmToken(confirm?.split("/").pop() ?? "", NOW.getTime()),
    ).toMatchObject({ valid: true, searchId: "s1" });
    expect(email?.text).toContain(`${SITE}/api/alerts/manage/`);
  });

  it("answers the same whether or not anything was sent", async () => {
    const { POST, sent } = setup();
    await POST(post(signup));
    // Within the per-address interval: throttled, but the reply is identical.
    const again = await POST(post(signup));
    expect(again.status).toBe(202);
    await expect(again.json()).resolves.toEqual(CHECK_EMAIL);
    expect(sent).toHaveLength(1);
  });

  it("rate-limits by IP before storing or sending", async () => {
    const limited = Response.json(
      { error: "Too many requests" },
      { status: 429 },
    );
    const { POST, docs, sent, deps } = setup({
      limit: vi.fn(async () => limited),
    });
    const response = await POST(post(signup));
    expect(response.status).toBe(429);
    expect(deps.limit).toHaveBeenCalledWith("ip:1.2.3.4");
    expect(docs.size).toBe(0);
    expect(sent).toHaveLength(0);
  });

  it("stops at the global daily cap", async () => {
    const { POST, sent } = setup({
      globalLimit: async () =>
        Response.json({ error: "Too many requests" }, { status: 429 }),
    });
    expect((await POST(post(signup))).status).toBe(429);
    expect(sent).toHaveLength(0);
  });

  it("gives bots that fill the honeypot the normal answer and does nothing", async () => {
    const { POST, docs, sent } = setup();
    const response = await POST(post({ ...signup, website: "spam.example" }));
    expect(response.status).toBe(202);
    expect(docs.size).toBe(0);
    expect(sent).toHaveLength(0);
  });

  it("refuses other origins, link-like searches, and a switched-off server", async () => {
    expect(
      (await setup().POST(post(signup, "https://evil.example"))).status,
    ).toBe(403);
    expect(
      (await setup().POST(post({ ...signup, query: "see https://x.example" })))
        .status,
    ).toBe(400);
    const off = await setup({ enabled: () => false }).POST(post(signup));
    expect(off.status).toBe(503);
    await expect(off.json()).resolves.toMatchObject({
      code: "EMAIL_ALERTS_OFF",
    });
  });

  it("reports a failed confirmation send", async () => {
    const { POST } = setup({
      mailer: async () => ({
        send: () => Promise.reject(new Error("resend down")),
      }),
    });
    expect((await POST(post(signup))).status).toBe(502);
  });
});
