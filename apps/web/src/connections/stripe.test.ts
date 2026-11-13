import { describe, expect, it } from "vitest";

import {
  charge,
  NOW,
  routed,
  stripeCharges,
  stripeSubscriptions,
} from "./fixtures";
import { ProviderError } from "./providerHttp";
import { majorUnits, moneyWords, readStripe, verifyStripe } from "./stripe";

const KEY = "rk_live_a1b2c3d4e5f6g7h8i9j0";

describe("money", () => {
  it("turns minor units into what a person reads, per currency", () => {
    expect(majorUnits(4900, "usd")).toBe(49);
    expect(majorUnits(4900, "JPY")).toBe(4900);
    expect(majorUnits(1234, "kwd")).toBe(1.234);
    expect(moneyWords(1240, "usd")).toBe("$1,240");
    expect(moneyWords(12.5, "usd")).toBe("$12.50");
  });
});

describe("reading Stripe", () => {
  it("posts revenue (succeeded charges minus refunds), paying customers and MRR", async () => {
    const { fetchImpl, asked, headers } = routed({
      "/v1/charges": stripeCharges,
      "/v1/subscriptions": stripeSubscriptions,
    });
    const { checks, notes } = await readStripe({
      key: KEY,
      repo: "me/app",
      now: NOW,
      fetchImpl,
    });
    const by = Object.fromEntries(
      checks.map((check) => [check.analysis, check]),
    );

    // 4900 + 4900 + (12000 - 2000) + 900 = 20700 cents; the failed charge and
    // the euro charge are not counted.
    expect(by["stripe-revenue"]).toMatchObject({
      repo: "me/app",
      verdict: "$207",
      measure: { value: 207, unit: "USD", better: "higher" },
      source: "Stripe · 4 charges",
      runBy: "Stripe",
      simulated: false,
      runAt: NOW.toISOString(),
    });
    expect(by["stripe-revenue"]?.detail).toContain("$20 refunded");
    // cus_ch_1 (twice), cus_ch_3 and a@b.co.
    expect(by["stripe-customers"]).toMatchObject({
      verdict: "3 paying",
      measure: { value: 3, unit: "" },
    });
    // 2 x $29 a month plus $1,200 a year at $100 a month.
    expect(by["stripe-mrr"]).toMatchObject({
      verdict: "$158",
      measure: { value: 158, unit: "USD" },
    });
    expect(notes).toEqual([
      "1 charges in other currencies were left out of the totals.",
    ]);

    // Only the last 30 days were asked for, with the key as a bearer token.
    const since = Number(asked[0]?.searchParams.get("created[gte]"));
    expect(since).toBe(Math.floor(NOW.getTime() / 1000) - 30 * 86_400);
    expect(headers[0]?.get("authorization")).toBe(`Bearer ${KEY}`);
    // Nothing in a Result carries the key.
    expect(JSON.stringify(checks)).not.toContain(KEY);
  });

  it("posts a true zero with no money, and no MRR without subscriptions", async () => {
    const { fetchImpl } = routed({
      "/v1/charges": { data: [], has_more: false },
      "/v1/subscriptions": { data: [], has_more: false },
    });
    const { checks } = await readStripe({
      key: KEY,
      repo: "me/app",
      now: NOW,
      fetchImpl,
    });
    expect(checks.map((check) => check.analysis)).toEqual([
      "stripe-revenue",
      "stripe-customers",
    ]);
    expect(checks[0]).toMatchObject({
      verdict: "No sales",
      measure: { value: 0 },
    });
  });

  it("skips MRR when the key can't read subscriptions", async () => {
    const { fetchImpl } = routed({
      "/v1/charges": { data: [charge("ch_1", 1000)], has_more: false },
      "/v1/subscriptions": new Response("{}", { status: 403 }),
    });
    const { checks } = await readStripe({
      key: KEY,
      repo: "me/app",
      now: NOW,
      fetchImpl,
    });
    expect(checks.map((check) => check.analysis)).toEqual([
      "stripe-revenue",
      "stripe-customers",
    ]);
  });

  it("follows pages and says when the total is a floor", async () => {
    let page = 0;
    const { fetchImpl } = routed({
      "/v1/charges": () => {
        page += 1;
        return {
          has_more: true,
          data: Array.from({ length: 100 }, (_, index) =>
            charge(`ch_${page}_${index}`, 100),
          ),
        };
      },
      "/v1/subscriptions": { data: [], has_more: false },
    });
    const { checks } = await readStripe({
      key: KEY,
      repo: "me/app",
      now: NOW,
      fetchImpl,
    });
    expect(page).toBe(10);
    expect(checks[0]?.source).toBe("Stripe · 1000+ charges");
    expect(checks[0]?.detail).toContain("floor");
  });

  it("fails as rejected when Stripe refuses the key", async () => {
    const { fetchImpl } = routed({
      "/v1/charges": new Response("{}", { status: 401 }),
    });
    await expect(
      readStripe({ key: KEY, repo: "me/app", now: NOW, fetchImpl }),
    ).rejects.toMatchObject({ kind: "rejected" });
    await expect(verifyStripe(KEY, fetchImpl)).rejects.toThrow(
      "Check it is a restricted key",
    );
    await expect(verifyStripe(KEY, fetchImpl)).rejects.toBeInstanceOf(
      ProviderError,
    );
  });
});
