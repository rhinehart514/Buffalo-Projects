import { describe, expect, it } from "vitest";

import type { WaitlistEntry } from "./contracts";
import {
  checkMaking,
  normalizeLink,
  orderLine,
  placeOf,
  placesById,
  planPriorEntries,
  priorFrom,
  publicCount,
  statusOf,
} from "./rules";

const OPENED = "2026-11-18T05:00:00.000Z";

function entry(
  overrides: Partial<WaitlistEntry> & { id: string },
): WaitlistEntry {
  return {
    email: `${overrides.id}@example.com`,
    uid: null,
    joinedAt: "2026-11-20T12:00:00.000Z",
    source: "direct",
    prior: null,
    makingLink: null,
    makingSentence: null,
    startingFresh: false,
    organization: null,
    projectAt: null,
    admittedAt: null,
    admittedBy: null,
    removedAt: null,
    updatedAt: "2026-11-20T12:00:00.000Z",
    ...overrides,
  };
}

describe("waitlist order and place", () => {
  const early = entry({
    id: "early",
    joinedAt: "2026-11-25T00:00:00.000Z",
    prior: { kind: "account", since: "2026-03-01T00:00:00.000Z" },
  });
  const earlier = entry({
    id: "earlier",
    joinedAt: "2026-11-26T00:00:00.000Z",
    prior: { kind: "early-access", since: "2026-02-01T00:00:00.000Z" },
  });
  const first = entry({ id: "first", joinedAt: "2026-11-19T00:00:00.000Z" });
  const second = entry({ id: "second", joinedAt: "2026-11-21T00:00:00.000Z" });
  const admitted = entry({
    id: "admitted",
    joinedAt: "2026-11-18T06:00:00.000Z",
    admittedAt: "2026-11-22T00:00:00.000Z",
  });
  const removed = entry({
    id: "removed",
    joinedAt: "2026-11-18T07:00:00.000Z",
    removedAt: "2026-11-22T00:00:00.000Z",
  });
  const all = [second, admitted, first, removed, early, earlier];

  it("puts people who were here before the waitlist first, then everyone by when they joined", () => {
    expect(orderLine(all).map((item) => item.id)).toEqual([
      "earlier",
      "early",
      "first",
      "second",
    ]);
  });

  it("counts place only among people still waiting", () => {
    expect(placeOf(first, all)).toBe(3);
    expect(placeOf(admitted, all)).toBeNull();
    expect(placeOf(removed, all)).toBeNull();
    expect([...placesById(all)]).toEqual([
      ["earlier", 1],
      ["early", 2],
      ["first", 3],
      ["second", 4],
    ]);
  });

  it("breaks a tie by id so the order never moves between reads", () => {
    const a = entry({ id: "a" });
    const b = entry({ id: "b" });
    expect(orderLine([b, a]).map((item) => item.id)).toEqual(["a", "b"]);
  });

  it("names the status: removed outranks admitted", () => {
    expect(statusOf(first)).toBe("waiting");
    expect(statusOf(admitted)).toBe("admitted");
    expect(
      statusOf({ admittedAt: "2026-11-22T00:00:00.000Z", removedAt: "x" }),
    ).toBe("removed");
  });
});

describe("the public count", () => {
  it("is shown only once at least 25 people are waiting", () => {
    expect(publicCount(0)).toBeNull();
    expect(publicCount(24)).toBeNull();
    expect(publicCount(25)).toBe(25);
    expect(publicCount(310)).toBe(310);
  });
});

describe("what someone is making", () => {
  it("keeps a link, a sentence, or both, and an organization", () => {
    expect(
      checkMaking({
        link: " github.com/maker/loom ",
        sentence: "  A loom   that weaves  ",
        organization: " Moog ",
      }),
    ).toEqual({
      ok: true,
      making: {
        makingLink: "https://github.com/maker/loom",
        makingSentence: "A loom that weaves",
        startingFresh: false,
        organization: "Moog",
      },
    });
  });

  it("treats empty text as no answer", () => {
    expect(checkMaking({ link: "", sentence: "  ", organization: "" })).toEqual(
      {
        ok: true,
        making: {
          makingLink: null,
          makingSentence: null,
          startingFresh: false,
          organization: null,
        },
      },
    );
  });

  it("takes 'Nothing yet' alone, never with a link or sentence", () => {
    expect(checkMaking({ startingFresh: true })).toMatchObject({
      ok: true,
      making: { startingFresh: true, makingLink: null },
    });
    expect(
      checkMaking({ startingFresh: true, sentence: "A shop" }),
    ).toMatchObject({ ok: false });
  });

  it("refuses links that are not web addresses and text that is too long", () => {
    expect(checkMaking({ link: "javascript:alert(1)" })).toMatchObject({
      ok: false,
    });
    expect(checkMaking({ link: "not a link" })).toMatchObject({ ok: false });
    expect(checkMaking({ sentence: "x".repeat(281) })).toMatchObject({
      ok: false,
      error: "Keep it to 280 characters.",
    });
    expect(checkMaking({ organization: "x".repeat(161) })).toMatchObject({
      ok: false,
    });
  });

  it("normalizes only http and https addresses with a real host", () => {
    expect(normalizeLink("http://shop.example.com/a")).toBe(
      "http://shop.example.com/a",
    );
    expect(normalizeLink("ftp://example.com")).toBeNull();
    expect(normalizeLink("https://localhost")).toBeNull();
    expect(normalizeLink("https://user:pass@example.com")).toBeNull();
  });
});

describe("people who were here first", () => {
  it("counts only an arrival before the waitlist opened, the earliest one", () => {
    expect(
      priorFrom(
        [
          { kind: "account", since: "2026-05-01T00:00:00.000Z" },
          { kind: "early-access", since: "2026-04-01T00:00:00.000Z" },
          null,
        ],
        OPENED,
      ),
    ).toEqual({ kind: "early-access", since: "2026-04-01T00:00:00.000Z" });
    expect(
      priorFrom(
        [{ kind: "account", since: "2026-11-19T00:00:00.000Z" }],
        OPENED,
      ),
    ).toBeNull();
    expect(
      priorFrom([{ kind: "account", since: "garbage" }], OPENED),
    ).toBeNull();
  });

  it("plans one entry per verified address, earliest arrival, skipping listed people", () => {
    const plans = planPriorEntries(
      [
        {
          uid: "u1",
          email: "Maker@Example.com",
          emailVerified: true,
          createdAt: "Mon, 01 Jun 2026 12:00:00 GMT",
        },
        {
          uid: "u2",
          email: "unverified@example.com",
          emailVerified: false,
          createdAt: "2026-01-01T00:00:00.000Z",
        },
        {
          uid: "u3",
          email: "late@example.com",
          emailVerified: true,
          createdAt: "2026-11-19T00:00:00.000Z",
        },
        {
          uid: "u4",
          email: "listed@example.com",
          emailVerified: true,
          createdAt: "2026-01-01T00:00:00.000Z",
        },
      ],
      [
        { email: "maker@example.com", createdAt: "2026-05-01T00:00:00.000Z" },
        { email: "org@example.com", createdAt: "2026-07-01T00:00:00.000Z" },
        { email: "nodate@example.com", createdAt: null },
      ],
      OPENED,
      (email) => email === "listed@example.com",
    );
    expect(plans).toEqual([
      {
        email: "maker@example.com",
        uid: "u1",
        source: "early-access",
        prior: { kind: "early-access", since: "2026-05-01T00:00:00.000Z" },
      },
      {
        email: "org@example.com",
        uid: null,
        source: "early-access",
        prior: { kind: "early-access", since: "2026-07-01T00:00:00.000Z" },
      },
    ]);
  });
});
