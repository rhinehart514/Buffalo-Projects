import type { StoredCheck } from "@buffalo/schema";
import { describe, expect, it } from "vitest";

import { productState, type ProductStateInput } from "./productState";

const NOW = Date.parse("2026-11-13T18:00:00Z");
const hoursAgo = (hours: number) =>
  new Date(NOW - hours * 3_600_000).toISOString();
const daysAgo = (days: number) => hoursAgo(days * 24);

const base: ProductStateInput = {
  nowMs: NOW,
  hasRepo: false,
  address: null,
  siteStatus: null,
  siteCheckedAt: null,
  deploy: null,
  commits30d: 0,
  lastCommitAt: null,
  pushedAt: hoursAgo(1),
  opens: [],
  answers: [],
  checks: [],
};

function check(
  analysis: string,
  value: number,
  at: string,
  extra: Partial<StoredCheck> = {},
): StoredCheck {
  return {
    repo: "me/thing",
    analysis,
    verdict: "3 charges this month",
    tone: "yes",
    measure: { value, unit: "$", better: "higher" },
    detail: "",
    source: "",
    simulated: false,
    runAt: at,
    runBy: "stripe",
    history: [],
    ...extra,
  };
}

describe("productState", () => {
  it("is Building with only a photo the owner put up", () => {
    const state = productState({ ...base, ownPicture: true });
    expect(state.stage).toBe("building");
    expect(state.proof).toBe("a photo of it, no address yet");
  });

  it("is Live when its page answers behind a sign-in or bot wall", () => {
    for (const status of [401, 403, 429]) {
      const state = productState({
        ...base,
        address: "https://www.etsy.com/shop/kimsbakery",
        siteStatus: status,
        siteCheckedAt: hoursAgo(5),
      });
      expect(state.stage).toBe("live");
      expect(state.proof).toBe("listed at etsy.com, behind a wall");
    }
  });

  it("is not Live when the page is missing or broken", () => {
    for (const status of [404, 500]) {
      const state = productState({
        ...base,
        address: "https://kimsbakery.example",
        siteStatus: status,
        siteCheckedAt: hoursAgo(5),
      });
      expect(state.stage).toBe("building");
    }
  });

  it("is an Idea with only a name", () => {
    const state = productState(base);
    expect(state.stage).toBe("idea");
    expect(state.line).toBe("Idea · no repo, address or photo yet");
    expect(state.next?.line).toBe(
      "Building next: a repo with commits, an address, or a photo of it",
    );
  });

  it("is Building with a repo that has recent commits", () => {
    const state = productState({
      ...base,
      hasRepo: true,
      commits30d: 12,
      lastCommitAt: hoursAgo(5),
    });
    expect(state.line).toBe("Building · 12 commits in 30 days");
    expect(state.next?.line).toBe("Live next: a working link to it");
  });

  it("is still Building, and Quiet, when the repo's last commit is old", () => {
    const state = productState({
      ...base,
      hasRepo: true,
      lastCommitAt: daysAgo(100),
      pushedAt: daysAgo(100),
    });
    expect(state.stage).toBe("building");
    expect(state.proof).toBe("last commit 3 mo ago");
    expect(state.quiet).toBe(true);
  });

  it("is Building when an address has not answered", () => {
    const state = productState({
      ...base,
      address: "https://thing.test",
      siteStatus: 503,
      siteCheckedAt: hoursAgo(6),
    });
    expect(state.stage).toBe("building");
    expect(state.proof).toBe("an address that isn’t answering");
  });

  it("is Live when the site check answered", () => {
    const state = productState({
      ...base,
      hasRepo: true,
      commits30d: 2,
      address: "https://thing.test",
      siteStatus: 200,
      siteCheckedAt: hoursAgo(6),
    });
    expect(state.line).toBe("Live · answered 6 h ago");
    expect(state.next?.line).toBe(
      "Used next: someone opening it, or a visitor count",
    );
  });

  it("is Live on a production deploy without an address", () => {
    const state = productState({
      ...base,
      hasRepo: true,
      deploy: { environment: "Production", state: "success", at: daysAgo(2) },
    });
    expect(state.line).toBe("Live · production deploy 2 d ago");
  });

  it("ignores a preview deploy and a failed one", () => {
    expect(
      productState({
        ...base,
        hasRepo: true,
        deploy: { environment: "Preview", state: "success", at: hoursAgo(1) },
      }).stage,
    ).toBe("building");
    expect(
      productState({
        ...base,
        hasRepo: true,
        deploy: {
          environment: "Production",
          state: "failure",
          at: hoursAgo(1),
        },
      }).stage,
    ).toBe("building");
  });

  it("is Used when others opened it this month", () => {
    const state = productState({
      ...base,
      address: "https://thing.test",
      siteStatus: 200,
      opens: [hoursAgo(3), daysAgo(2), daysAgo(40)],
      answers: [daysAgo(1)],
    });
    expect(state.line).toBe("Used · 2 opens, 1 answer this month");
  });

  it("does not count opens older than 30 days", () => {
    expect(productState({ ...base, opens: [daysAgo(31)] }).stage).toBe("idea");
  });

  it("is Used from a users result", () => {
    const state = productState({
      ...base,
      checks: [
        check("vercel-visitors", 420, hoursAgo(5), {
          label: "Vercel",
          verdict: "420 visitors",
        }),
      ],
    });
    expect(state.line).toBe("Used · Vercel, 420 visitors");
  });

  it("is Paid from a revenue result above zero in 90 days", () => {
    const state = productState({
      ...base,
      hasRepo: true,
      checks: [check("stripe-revenue", 240, daysAgo(20), { label: "Stripe" })],
    });
    expect(state.stage).toBe("paid");
    expect(state.line).toBe("Paid · Stripe, 3 charges this month");
    expect(state.next).toBeNull();
  });

  it("is not Paid for zero revenue or a result older than 90 days", () => {
    expect(
      productState({
        ...base,
        checks: [check("stripe-revenue", 0, hoursAgo(1))],
      }).stage,
    ).toBe("idea");
    expect(
      productState({
        ...base,
        checks: [check("stripe-revenue", 50, daysAgo(91))],
      }).stage,
    ).toBe("idea");
  });

  it("marks Quiet when nothing moved in 30 days, and says when it last did", () => {
    const state = productState({
      ...base,
      hasRepo: true,
      address: "https://thing.test",
      siteStatus: 200,
      siteCheckedAt: daysAgo(45),
      pushedAt: daysAgo(45),
      lastCommitAt: daysAgo(45),
    });
    expect(state.stage).toBe("live");
    expect(state.quiet).toBe(true);
    expect(state.last).toBe("45 d ago");
  });

  it("does not count a site check as movement", () => {
    const state = productState({
      ...base,
      hasRepo: true,
      address: "https://thing.test",
      siteStatus: 200,
      siteCheckedAt: hoursAgo(1),
      pushedAt: daysAgo(90),
      lastCommitAt: daysAgo(90),
    });
    expect(state.quiet).toBe(true);
  });

  it("is not Quiet while something moved this month", () => {
    expect(productState({ ...base, pushedAt: daysAgo(3) }).quiet).toBe(false);
  });

  it("lists five steps, reached ones through the current", () => {
    const state = productState({
      ...base,
      address: "https://thing.test",
      siteStatus: 200,
    });
    expect(state.path.map((step) => step.reached)).toEqual([
      true,
      true,
      true,
      false,
      false,
    ]);
  });
});
