import { describe, expect, it } from "vitest";

import { isDigestDue } from "./digest";
import {
  CONFIRMATION_LIMIT,
  confirmSearch,
  EmailSignupSchema,
  removeEmailSearch,
  requestSignup,
  toDigestSubscriber,
  unsubscribeAll,
  type EmailSubscription,
  type SignupRequest,
} from "./emailSubscriptions";

import { buildLocalSearchIntent } from "@/map/publicSearch";

const T0 = new Date("2026-10-19T12:00:00.000Z");
const at = (minutes: number) => new Date(T0.getTime() + minutes * 60_000);

function ask(query: string, id = `s-${query.length}`): SignupRequest {
  return {
    email: "Person@Example.com",
    query,
    intent: buildLocalSearchIntent(query),
    mode: "local",
    layers: ["job"],
    frequency: "weekly",
    newSearchId: id,
  };
}

function signUp(
  current: EmailSubscription | null,
  query: string,
  when: Date,
  id?: string,
) {
  return requestSignup(current, ask(query, id), when);
}

describe("requestSignup", () => {
  it("stores a pending search and asks for one confirmation email", () => {
    const { next, outcome } = signUp(null, "nurse jobs", T0, "s1");
    expect(outcome).toEqual({ kind: "send", searchId: "s1" });
    expect(next).toMatchObject({
      email: "person@example.com",
      status: "pending",
      searches: [{ id: "s1", query: "nurse jobs", confirmedAt: null }],
      confirmationSends: [T0.getTime()],
    });
  });

  it("resends for the same words instead of adding a second search", () => {
    const first = signUp(null, "nurse jobs", T0, "s1").next;
    const again = signUp(first, "Nurse   jobs", at(5), "s2");
    expect(again.outcome).toEqual({ kind: "send", searchId: "s1" });
    expect(again.next?.searches).toHaveLength(1);
  });

  it("limits confirmation email per address", () => {
    const first = signUp(null, "nurse jobs", T0, "s1").next;
    expect(signUp(first, "chef jobs", at(0.1)).outcome).toEqual({
      kind: "throttled",
    });
    let current = first;
    for (let index = 1; index < CONFIRMATION_LIMIT.perDay; index += 1) {
      current = signUp(
        current,
        `query ${index}`,
        at(index),
        `s${index + 1}`,
      ).next;
    }
    expect(
      signUp(current, "one more", at(CONFIRMATION_LIMIT.perDay + 1)).outcome,
    ).toEqual({ kind: "throttled" });
    // A day later the budget is back.
    expect(signUp(current, "one more", at(25 * 60)).outcome.kind).toBe("send");
  });

  it("sends nothing for a search that is already confirmed", () => {
    const pending = signUp(null, "nurse jobs", T0, "s1").next;
    const active = confirmSearch(pending, "s1", T0.getTime(), at(1)).next;
    expect(signUp(active, "nurse jobs", at(10)).outcome).toEqual({
      kind: "already-active",
    });
  });
});

describe("confirmSearch", () => {
  it("activates the address and only the confirmed search", () => {
    let current = signUp(null, "nurse jobs", T0, "s1").next;
    current = signUp(current, "chef jobs", at(1), "s2").next;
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
    const pending = signUp(null, "nurse jobs", T0, "s1").next;
    if (!pending) {
      throw new Error("expected a subscription");
    }
    const gone = unsubscribeAll(pending, at(5));
    expect(gone).toMatchObject({
      email: null,
      status: "unsubscribed",
      searches: [],
    });
    expect(confirmSearch(gone, "s1", T0.getTime(), at(6)).outcome).toEqual({
      kind: "missing",
    });
    // Signing up again starts over as pending, keeping the send history.
    const again = signUp(gone, "nurse jobs", at(10), "s9").next;
    expect(again).toMatchObject({
      status: "pending",
      searches: [{ id: "s9" }],
    });
    expect(again?.confirmationSends).toHaveLength(2);
  });

  it("removing the last confirmed search unsubscribes", () => {
    const pending = signUp(null, "nurse jobs", T0, "s1").next;
    const active = confirmSearch(pending, "s1", T0.getTime(), at(1)).next;
    if (!active) {
      throw new Error("expected a subscription");
    }
    expect(removeEmailSearch(active, "s1", at(2)).status).toBe("unsubscribed");
  });
});

describe("toDigestSubscriber", () => {
  it("includes only active addresses and confirmed searches, counted from confirmation", () => {
    let current = signUp(null, "nurse jobs", T0, "s1").next;
    if (!current) {
      throw new Error("expected a subscription");
    }
    expect(toDigestSubscriber("es_1", current)).toBeNull();
    current = signUp(current, "chef jobs", at(1), "s2").next;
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
  const base = { email: "a@example.com", layers: ["job"] };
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
