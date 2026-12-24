import { describe, expect, it } from "vitest";

import {
  employerReadView,
  OPTIONAL_QUESTIONS,
  QUESTIONS_PER_READ,
  readStatus,
  grantsOnDomain,
  recipientDomain,
  selectQuestions,
  summarizeRoles,
  whyLine,
  type EmployerReadLink,
} from "./employerRead";
import type { OpenRole } from "./openRolesRead";

import type { PooledAsk } from "@/exchanges/pool";
import { displayHost } from "@/lib/displayHost";

const T0 = new Date("2026-11-10T15:00:00.000Z");
const day = (n: number) =>
  new Date(T0.getTime() + n * 86_400_000).toISOString();

const role = (id: string, over: Partial<OpenRole> = {}): OpenRole => ({
  id,
  key: id,
  title: `Role ${id}`,
  href: `/jobs/${id}`,
  jobId: id,
  place: "Buffalo, NY",
  days: 10,
  floor: false,
  returns: 0,
  pay: null,
  applyHref: null,
  said: null,
  ...over,
});

function pooled(
  jobId: string,
  askers: number,
  over: Partial<PooledAsk> = {},
): PooledAsk {
  const people = Array.from({ length: askers }, (_, n) => ({
    uid: `u${jobId}${n}`,
    exchangeId: `e${jobId}${n}`,
  }));
  return {
    id: `moog__${jobId}`,
    organizationSlug: "moog",
    organizationName: "Moog",
    jobId,
    subject: "Is it still open?",
    askers: people,
    askerIds: people.map((person) => person.uid),
    firstAskedAt: day(0),
    lastAskedAt: day(0),
    answer: null,
    ...over,
  };
}

const none = new Set<string>();

describe("choosing the questions", () => {
  it("asks what people are waiting on first, most people then longest waiting, then the roles least certain", () => {
    const roles = [
      role("quiet"),
      role("long", { days: 70 }),
      role("back", { days: 20, returns: 2 }),
      role("floor", { days: 90, floor: true }),
      role("few"),
      role("many"),
      role("old"),
    ];
    const picked = selectQuestions({
      roles,
      pooled: [
        pooled("few", 1, { firstAskedAt: day(-5) }),
        pooled("many", 3),
        pooled("old", 1, { firstAskedAt: day(-9) }),
      ],
      freshKeys: none,
    });
    expect(picked.map((question) => question.key)).toEqual([
      "many",
      "old",
      "few",
      "back",
      "floor",
      "long",
    ]);
    expect(picked[0]).toEqual({
      key: "many",
      askIds: ["moog__many"],
      askers: 3,
    });
    expect(picked.at(-1)).toEqual({ key: "long", askIds: [], askers: 0 });
  });

  it("asks about at most eight, and keeps a limited number more on the page", () => {
    const roles = Array.from({ length: 60 }, (_, i) =>
      role(`r${i}`, { days: 61 + i }),
    );
    const picked = selectQuestions({ roles, pooled: [], freshKeys: none });
    expect(picked).toHaveLength(QUESTIONS_PER_READ + OPTIONAL_QUESTIONS);
    expect(picked[0]?.key).toBe("r59");
  });

  it("counts people once across jobs, and skips answered, empty and closed questions", () => {
    const shared = { uid: "same", exchangeId: "e" };
    const picked = selectQuestions({
      roles: [
        role("a", { key: "title", jobId: "a" }),
        role("b", { key: "title", jobId: "b" }),
      ],
      pooled: [
        pooled("a", 0, { askers: [shared], askerIds: ["same"] }),
        pooled("b", 0, { askers: [shared], askerIds: ["same"], id: "moog__b" }),
        pooled("gone", 2),
        pooled("a", 2, { id: "done", answer: { note: "Filled.", at: day(0) } }),
        pooled("b", 0, { id: "empty", askers: [], askerIds: [] }),
      ],
      freshKeys: none,
    });
    expect(picked).toEqual([
      { key: "title", askIds: ["moog__a", "moog__b"], askers: 1 },
    ]);
  });

  it("does not ask again about a role the employer answered lately, unless people are waiting", () => {
    const roles = [role("a", { days: 80 }), role("b", { days: 90 })];
    const picked = selectQuestions({
      roles,
      pooled: [pooled("a", 1)],
      freshKeys: new Set(["a", "b"]),
    });
    expect(picked.map((question) => question.key)).toEqual(["a"]);
  });

  it("leaves out roles that are new, and roles with no age", () => {
    const picked = selectQuestions({
      roles: [role("new", { days: 2 }), role("blank", { days: null })],
      pooled: [],
      freshKeys: none,
    });
    expect(picked).toEqual([]);
  });

  it("sums up a title's openings by the longest-running one", () => {
    const [summary] = summarizeRoles([
      role("a", { key: "nurse", title: "Nurse", days: 5 }),
      role("b", { key: "nurse", days: 40, returns: 1 }),
      role("c", { key: "nurse", days: null, returns: 3 }),
    ]);
    expect(summary).toMatchObject({
      title: "Nurse",
      openings: 3,
      days: 40,
      floor: false,
      returns: 3,
      jobIds: ["a", "b", "c"],
    });
  });
});

describe("saying why a role is asked about", () => {
  const summary = (
    over: Partial<ReturnType<typeof summarizeRoles>[number]> = {},
  ) => ({
    key: "k",
    title: "T",
    openings: 1,
    days: 62,
    floor: false,
    returns: 0,
    jobIds: ["k"],
    ...over,
  });

  it("states what we know, and never counts a single asker", () => {
    expect(whyLine(summary(), 0, null)).toBe("Up 62 days");
    expect(whyLine(summary({ returns: 2, openings: 3 }), 0, null)).toBe(
      "Up 62 days · posted again 2 times after closing · 3 openings",
    );
    expect(whyLine(summary({ returns: 1 }), 1, null)).toBe(
      "People are waiting to hear · up 62 days · posted again after closing",
    );
    expect(whyLine(summary(), 4, null)).not.toMatch(/\d people/u);
    expect(whyLine(summary(), 5, null)).toMatch(
      /^5 people are waiting to hear/u,
    );
  });

  it("dates a floor to when we started reading", () => {
    expect(
      whyLine(summary({ floor: true }), 0, "2026-08-10T12:00:00.000Z"),
    ).toBe("Up since before Aug 10");
    expect(whyLine(summary({ days: 0 }), 0, null)).toBe("Up today");
  });
});

const link = (over: Partial<EmployerReadLink> = {}): EmployerReadLink => ({
  schemaVersion: 1,
  organizationId: "org:moog",
  organizationSlug: "moog",
  organizationName: "Moog",
  siteDomain: "moog.com",
  recipientEmail: "jane@moog.com",
  createdBy: "operator",
  createdAt: day(0),
  expiresAt: day(30),
  revokedAt: null,
  firstOpenedAt: null,
  questions: [],
  published: {},
  lastPublishedAt: null,
  ...over,
});

describe("what the employer sees", () => {
  it("shows the link's questions against today's roles, with what is already published", () => {
    const view = employerReadView(
      link({
        questions: Array.from({ length: 10 }, (_, i) => ({
          key: `r${i}`,
          askIds: [],
          askers: 0,
        })),
        published: { r1: { answer: "filled", at: day(2) } },
      }),
      Array.from({ length: 9 }, (_, i) => role(`r${i}`, { days: 70 })),
      null,
    );
    // r9 has closed since the link was made.
    expect(view.questions).toHaveLength(9);
    expect(view.asked).toBe(QUESTIONS_PER_READ);
    expect(view.questions[1]).toMatchObject({
      key: "r1",
      answer: "filled",
      answeredAt: day(2),
    });
    expect(view.questions[0]).toMatchObject({
      answer: null,
      why: "Up 70 days",
    });
    expect(view.askAgainDays).toBe(30);
    expect(JSON.stringify(view)).not.toMatch(/uid|exchange/u);
  });
});

describe("where a link stands", () => {
  const now = new Date(day(5));
  it("tells an operator how far it got", () => {
    expect(readStatus(link(), now)).toBe("unopened");
    expect(readStatus(link({ firstOpenedAt: day(1) }), now)).toBe("opened");
    expect(
      readStatus(
        link({ published: { a: { answer: "filled", at: day(2) } } }),
        now,
      ),
    ).toBe("published");
    expect(readStatus(link({ expiresAt: day(4) }), now)).toBe("expired");
    expect(
      readStatus(link({ revokedAt: day(3), firstOpenedAt: day(1) }), now),
    ).toBe("revoked");
  });
});

describe("whether the recipient is on the organization's own domain", () => {
  it("compares the email with the organization's website, not its apply links", () => {
    expect(displayHost("https://www.moog.com/careers")).toBe("moog.com");
    expect(displayHost("not a url")).toBeNull();
    expect(displayHost(null)).toBeNull();
    expect(recipientDomain("jane@moog.com", "moog.com")).toBe("same");
    expect(recipientDomain("jane@Careers.Moog.com", "moog.com")).toBe("same");
    expect(recipientDomain("jane@moog.com", "careers.moog.com")).toBe("same");
    expect(recipientDomain("jane@gmail.com", "moog.com")).toBe("different");
    expect(recipientDomain("jane@notmoog.com", "moog.com")).toBe("different");
    expect(recipientDomain("jane@moog.com", null)).toBe("unknown");
    expect(recipientDomain("jane", "moog.com")).toBe("unknown");
  });
});

describe("grantsOnDomain", () => {
  it("grants an address on the site's domain or a subdomain of it", () => {
    expect(grantsOnDomain("jane@moog.com", "moog.com")).toBe(true);
    expect(grantsOnDomain("jane@careers.moog.com", "moog.com")).toBe(true);
  });

  it("never grants an address on a parent of the site's domain", () => {
    expect(grantsOnDomain("jane@moog.com", "careers.moog.com")).toBe(false);
    expect(grantsOnDomain("student@buffalo.edu", "cse.buffalo.edu")).toBe(
      false,
    );
  });

  it("sends schools, governments and shared hosts to review", () => {
    expect(grantsOnDomain("student@buffalo.edu", "buffalo.edu")).toBe(false);
    expect(grantsOnDomain("clerk@erie.gov", "erie.gov")).toBe(false);
    expect(grantsOnDomain("a@shop.myshopify.com", "shop.myshopify.com")).toBe(
      false,
    );
  });

  it("grants nothing without a known site or a real address", () => {
    expect(grantsOnDomain("jane@moog.com", null)).toBe(false);
    expect(grantsOnDomain("jane", "moog.com")).toBe(false);
    expect(grantsOnDomain("jane@notmoog.com", "moog.com")).toBe(false);
  });
});
