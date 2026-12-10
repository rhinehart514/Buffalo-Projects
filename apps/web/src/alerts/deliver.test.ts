import { afterEach, describe, expect, it, vi } from "vitest";

import { deliverDigests, digestIdempotencyKey, maskAddress } from "./deliver";
import type { Digest } from "./digest";
import { renderDigestEmail } from "./email";
import { DuplicateSendError, type Mailer } from "@/services/mailer";
import {
  createUnsubscribeToken,
  verifyUnsubscribeToken,
} from "./unsubscribeToken";

const SITE = "https://buffaloprojects.com";

const withMatch: Digest = {
  uid: "owner",
  searches: [
    {
      searchId: "s1",
      query: "nurse <jobs>",
      candidates: 2,
      judged: true,
      entries: [
        {
          kind: "job",
          title: "Registered nurse & educator",
          organization: "Roswell",
          details: ["Buffalo, NY", "$60,000"],
          path: "/jobs/nurse",
          relevance: 0.8,
        },
      ],
    },
  ],
  interestMatches: [],
  interestMark: null,
  eventAlerts: [
    {
      kinds: ["moved", "cancelled"],
      savedItemId: "event:pitch",
      currentEventId: "pitch",
      name: "Pitch night",
      before: { dateOrCadence: "Oct 1", venue: "Hall", status: "upcoming" },
      after: { dateOrCadence: "Oct 8", venue: "Hall", status: "cancelled" },
      sourceUrl: "https://example.com/pitch",
    },
  ],
  checkedThrough: "2026-09-25T17:00:00.000Z",
};

const empty: Digest = {
  uid: "quiet",
  searches: [
    {
      searchId: "s2",
      query: "welding",
      candidates: 0,
      judged: false,
      entries: [],
    },
  ],
  eventAlerts: [],
  interestMatches: [],
  interestMark: null,
  checkedThrough: "2026-09-25T17:00:00.000Z",
};

describe("renderDigestEmail", () => {
  const email = renderDigestEmail(withMatch, {
    site: SITE,
    unsubscribe: `${SITE}/api/alerts/unsubscribe/token`,
    manage: `${SITE}/app/settings#alerts`,
  });

  it("uses fixed copy around published fields", () => {
    expect(email.subject).toBe(
      "New matches and an update on an event you saved",
    );
    expect(email.text).toContain("New for “nurse <jobs>”");
    expect(email.text).toContain(
      "- Registered nurse & educator · Roswell\n  Buffalo, NY · $60,000\n  https://buffaloprojects.com/jobs/nurse?utm_source=alerts&utm_medium=email&utm_campaign=digest",
    );
    expect(email.text).toContain("Moved from Oct 1 to Oct 8.");
    expect(email.text).toContain("Cancelled by its host.");
    expect(email.text).toContain(
      "Unsubscribe from all alerts: https://buffaloprojects.com/api/alerts/unsubscribe/token",
    );
    expect(email.text).toContain(`${SITE}/app/settings#alerts`);
  });

  it("tags links to our pages and leaves a host's source link untouched", () => {
    expect(email.html).toContain(
      `${SITE}/events/pitch?utm_source=alerts&amp;utm_medium=email&amp;utm_campaign=digest`,
    );
    const withdrawn = renderDigestEmail(
      {
        ...withMatch,
        eventAlerts: withMatch.eventAlerts.map((alert) => ({
          ...alert,
          currentEventId: null,
        })),
      },
      { site: SITE, unsubscribe: "u", manage: "m" },
    );
    expect(withdrawn.html).toContain('href="https://example.com/pitch"');
  });

  it("escapes record fields in HTML", () => {
    expect(email.html).toContain("nurse &lt;jobs&gt;");
    expect(email.html).toContain("Registered nurse &amp; educator");
    expect(email.html).not.toContain("<jobs>");
  });

  it("names only event updates when no search matched", () => {
    expect(
      renderDigestEmail(
        { ...withMatch, searches: [] },
        { site: SITE, unsubscribe: "u", manage: "m" },
      ).subject,
    ).toBe("An event you saved has changed");
  });
});

describe("deliverDigests", () => {
  const markChecked = vi.fn(async () => undefined);
  const addresses = new Map([
    ["owner", "owner@example.com"],
    ["quiet", "quiet@example.com"],
  ]);

  afterEach(() => {
    markChecked.mockClear();
  });

  it("sends one email per person with something new, with one-click unsubscribe", async () => {
    const sent: Parameters<Mailer["send"]>[0][] = [];
    const report = await deliverDigests({
      digests: [withMatch, empty],
      store: { markChecked },
      addresses,
      site: SITE,
      links: (uid) => ({
        unsubscribe: `${SITE}/api/alerts/unsubscribe/${uid}-token`,
        manage: `${SITE}/app/settings#alerts`,
      }),
      mailer: {
        send: async (email) => {
          sent.push(email);
        },
      },
    });
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({
      to: "owner@example.com",
      headers: {
        "List-Unsubscribe": `<${SITE}/api/alerts/unsubscribe/owner-token>`,
        "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
      },
    });
    expect(report).toMatchObject({
      dryRun: false,
      evaluated: 2,
      sent: 1,
      empty: 1,
      failed: 0,
    });
    expect(report.emails[0]).toMatchObject({
      to: "o***@example.com",
      text: null,
    });
    expect(report.checks).toHaveLength(2);
    expect(markChecked.mock.calls).toEqual([
      ["owner", "2026-09-25T17:00:00.000Z"],
      ["quiet", "2026-09-25T17:00:00.000Z"],
    ]);
  });

  it("leaves a failed send's window open for the next run", async () => {
    const report = await deliverDigests({
      digests: [withMatch],
      store: { markChecked },
      addresses,
      site: SITE,
      links: () => ({ unsubscribe: "u", manage: "m" }),
      mailer: { send: () => Promise.reject(new Error("smtp down")) },
    });
    expect(report).toMatchObject({ sent: 0, failed: 1 });
    expect(markChecked).not.toHaveBeenCalled();
  });

  it("keeps going when one person's record fails, and says so", async () => {
    const send = vi.fn(async () => undefined);
    markChecked.mockImplementationOnce(async () => {
      throw new Error("firestore unavailable");
    });
    const report = await deliverDigests({
      digests: [withMatch, { ...withMatch, uid: "quiet" }],
      store: { markChecked },
      addresses,
      site: SITE,
      links: () => ({ unsubscribe: "u", manage: "m" }),
      mailer: { send },
    });
    expect(send).toHaveBeenCalledTimes(2);
    expect(markChecked.mock.calls.map(([uid]) => uid)).toEqual([
      "owner",
      "quiet",
    ]);
    expect(report).toMatchObject({ sent: 2, failed: 0, recordFailed: 1 });
  });

  it("keys each send by recipient and window, and records a replayed key", async () => {
    const keys: Array<string | undefined> = [];
    const report = await deliverDigests({
      digests: [withMatch],
      store: { markChecked },
      addresses,
      site: SITE,
      links: () => ({ unsubscribe: "u", manage: "m" }),
      mailer: {
        send: async (email) => {
          keys.push(email.idempotencyKey);
          throw new DuplicateSendError();
        },
      },
    });
    expect(keys).toEqual(["digest/owner/2026-09-25T17:00:00.000Z"]);
    expect(report).toMatchObject({ sent: 0, failed: 0 });
    expect(markChecked).toHaveBeenCalledWith(
      "owner",
      "2026-09-25T17:00:00.000Z",
    );
  });

  it("keys an event-only email by what it says", () => {
    const eventsOnly = { ...withMatch, searches: [], checkedThrough: null };
    const key = digestIdempotencyKey(eventsOnly, "moved");
    expect(key).toMatch(/^digest\/owner\/[0-9a-f]{32}$/u);
    expect(digestIdempotencyKey(eventsOnly, "moved")).toBe(key);
    expect(digestIdempotencyKey(eventsOnly, "cancelled")).not.toBe(key);
  });

  it("keeps matches pending when no verified address is available", async () => {
    const report = await deliverDigests({
      digests: [{ ...withMatch, uid: "unverified" }],
      store: { markChecked },
      addresses,
      site: SITE,
      links: () => ({ unsubscribe: "u", manage: "m" }),
      mailer: { send: vi.fn() },
    });
    expect(report).toMatchObject({ noAddress: 1, sent: 0 });
    expect(markChecked).not.toHaveBeenCalled();
  });

  it("renders a dry run into the report without sending or recording", async () => {
    const report = await deliverDigests({
      digests: [withMatch, { ...withMatch, uid: "unverified" }],
      store: { markChecked },
      addresses,
      site: SITE,
      links: () => ({
        unsubscribe: `${SITE}/api/alerts/unsubscribe/dry-run`,
        manage: `${SITE}/app/settings#alerts`,
      }),
      mailer: null,
    });
    expect(report).toMatchObject({ dryRun: true, sent: 0, noAddress: 1 });
    expect(report.emails[0]?.text).toContain("Registered nurse & educator");
    expect(markChecked).not.toHaveBeenCalled();
  });

  it("masks addresses", () => {
    expect(maskAddress("jacob@example.com")).toBe("j***@example.com");
  });
});

describe("unsubscribe tokens", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("round-trips an account id and rejects forgeries", () => {
    vi.stubEnv("UNSUBSCRIBE_SECRET", "test-secret");
    const token = createUnsubscribeToken("uid_123");
    expect(verifyUnsubscribeToken(token)).toBe("uid_123");
    expect(verifyUnsubscribeToken(token.replace("uid_123", "uid_456"))).toBe(
      null,
    );
    expect(verifyUnsubscribeToken("uid_123")).toBe(null);
    vi.stubEnv("UNSUBSCRIBE_SECRET", "other-secret");
    expect(verifyUnsubscribeToken(token)).toBe(null);
  });

  it("refuses to sign without a secret", () => {
    vi.stubEnv("UNSUBSCRIBE_SECRET", "");
    expect(() => createUnsubscribeToken("uid_123")).toThrow(
      "UNSUBSCRIBE_SECRET",
    );
    expect(verifyUnsubscribeToken("uid_123.abc")).toBe(null);
  });
});
