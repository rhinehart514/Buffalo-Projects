import { describe, expect, it } from "vitest";

import { isDigestDue } from "./digest";
import {
  confirmSearch,
  EmailSignupSchema,
  removeEmailSearch,
  toDigestSubscriber,
  unsubscribeAll,
  type EmailSubscription,
} from "./emailSubscriptions";

import { pendingEmailSubscription } from "@/test/pendingEmailSubscription";

const T0 = new Date("2026-10-19T12:00:00.000Z");
const at = (minutes: number) => new Date(T0.getTime() + minutes * 60_000);

function pending(...queries: string[]): EmailSubscription {
  return pendingEmailSubscription({ queries, at: T0 });
}

describe("confirmSearch", () => {
  it("activates the address and only the confirmed search", () => {
    const current = pending("nurse jobs", "chef jobs");
    const { next, outcome } = confirmSearch(current, "s1", T0.getTime(), at(2));
    expect(outcome.kind).toBe("confirmed");
    expect(next?.status).toBe("active");
    expect(next?.searches.map((search) => Boolean(search.confirmedAt))).toEqual(
      [true, false],
    );
    expect(confirmSearch(next, "s1", T0.getTime(), at(3)).outcome.kind).toBe(
      "already-confirmed",
    );
  });

  it("never restarts email from a link mailed before an unsubscribe", () => {
    const gone = unsubscribeAll(pending("nurse jobs"), at(5));
    expect(gone).toMatchObject({
      email: null,
      status: "unsubscribed",
      searches: [],
    });
    expect(confirmSearch(gone, "s1", T0.getTime(), at(6)).outcome).toEqual({
      kind: "missing",
    });
  });

  it("removing the last confirmed search unsubscribes", () => {
    const active = confirmSearch(
      pending("nurse jobs"),
      "s1",
      T0.getTime(),
      at(1),
    ).next;
    if (!active) {
      throw new Error("expected a subscription");
    }
    expect(removeEmailSearch(active, "s1", at(2)).status).toBe("unsubscribed");
  });
});

describe("toDigestSubscriber", () => {
  it("includes only active addresses and confirmed searches, counted from confirmation", () => {
    let current: EmailSubscription | null = pending("nurse jobs", "chef jobs");
    expect(toDigestSubscriber("es_1", current)).toBeNull();
    current = confirmSearch(current, "s1", T0.getTime(), at(30)).next;
    if (!current) {
      throw new Error("expected a subscription");
    }
    const subscriber = toDigestSubscriber("es_1", current);
    expect(subscriber).toMatchObject({
      uid: "email:es_1",
      preferences: { frequency: "weekly", savedEventAlerts: false },
      searches: [{ id: "s1", createdAt: at(30).toISOString() }],
      savedEventIds: [],
    });
    expect(subscriber && isDigestDue(subscriber, at(60).toISOString())).toBe(
      true,
    );
    expect(toDigestSubscriber("es_1", unsubscribeAll(current, at(40)))).toBe(
      null,
    );
  });
});

describe("EmailSignupSchema", () => {
  const base = { layers: ["job"] };
  it("accepts plain words and defaults to weekly", () => {
    expect(
      EmailSignupSchema.parse({ ...base, query: "welding jobs" }).frequency,
    ).toBe("weekly");
  });
  it.each([
    "jobs at https://spam.example",
    "visit www.spam.example",
    "mail me@spam.example",
    "line\nbreak",
  ])("rejects link-like or multi-line words: %s", (query) => {
    expect(EmailSignupSchema.safeParse({ ...base, query }).success).toBe(false);
  });
});
