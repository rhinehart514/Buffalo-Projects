// Reads true sales numbers from Stripe with a restricted, read-only key and
// turns them into Results. Pure: `fetchImpl` is injected, nothing is stored.

import type { ProjectCheck } from "@buffalo/schema";
import { z } from "zod";

import {
  getJson,
  type JsonValue,
  ProviderError,
  type ProviderFetch,
} from "./providerHttp";

const API = "https://api.stripe.com/v1";
const DAY_MS = 86_400_000;
const PAGE = 100;
const MAX_CHARGE_PAGES = 10;
const MAX_SUBSCRIPTION_PAGES = 5;

const chargeSchema = z.object({
  id: z.string(),
  status: z.string(),
  paid: z.boolean().optional(),
  amount: z.number(),
  amount_refunded: z.number().default(0),
  currency: z.string(),
  customer: z.string().nullish(),
  receipt_email: z.string().nullish(),
  billing_details: z.object({ email: z.string().nullish() }).nullish(),
});
type Charge = z.infer<typeof chargeSchema>;

const chargePageSchema = z.object({
  data: z.array(chargeSchema),
  has_more: z.boolean().default(false),
});

const subscriptionSchema = z.object({
  id: z.string().optional(),
  status: z.string(),
  items: z.object({
    data: z.array(
      z.object({
        quantity: z.number().nullish(),
        price: z
          .object({
            unit_amount: z.number().nullish(),
            currency: z.string(),
            recurring: z
              .object({
                interval: z.enum(["day", "week", "month", "year"]),
                interval_count: z.number().default(1),
              })
              .nullish(),
          })
          .nullish(),
      }),
    ),
  }),
});
type Subscription = z.infer<typeof subscriptionSchema>;

const subscriptionPageSchema = z.object({
  data: z.array(subscriptionSchema),
  has_more: z.boolean().default(false),
});

const ZERO_DECIMAL = new Set(
  "bif clp djf gnf jpy kmf krw mga pyg rwf ugx vnd vuv xaf xof xpf".split(" "),
);
const THREE_DECIMAL = new Set("bhd iqd jod kwd omr tnd".split(" "));

/** Minor units (cents) to the amount a person reads. */
export function majorUnits(minor: number, currency: string): number {
  const code = currency.toLowerCase();
  const divisor = ZERO_DECIMAL.has(code)
    ? 1
    : THREE_DECIMAL.has(code)
      ? 1000
      : 100;
  return minor / divisor;
}

/** "$1,240" or "$12.50"; the code and amount when the currency is unknown. */
export function moneyWords(amount: number, currency: string): string {
  const code = currency.toUpperCase();
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: code,
      minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
      maximumFractionDigits: Math.abs(amount) >= 1000 ? 0 : 2,
    }).format(amount);
  } catch {
    return `${Math.round(amount * 100) / 100} ${code}`;
  }
}

async function charges(
  key: string,
  sinceSeconds: number,
  fetchImpl: ProviderFetch,
): Promise<{ list: Charge[]; capped: boolean }> {
  const list: Charge[] = [];
  let after: string | undefined;
  for (let page = 0; page < MAX_CHARGE_PAGES; page += 1) {
    const query = new URLSearchParams({
      limit: String(PAGE),
      "created[gte]": String(sinceSeconds),
    });
    if (after) {
      query.set("starting_after", after);
    }
    const body = chargePageSchema.safeParse(
      await getJson(fetchImpl, `${API}/charges?${query}`, {
        Authorization: `Bearer ${key}`,
      }),
    );
    if (!body.success) {
      throw new ProviderError(
        "unavailable",
        "answered with an unfamiliar shape",
      );
    }
    list.push(...body.data.data);
    const last = body.data.data.at(-1);
    if (!body.data.has_more || !last) {
      return { list, capped: false };
    }
    after = last.id;
  }
  return { list, capped: true };
}

/** Charges that took money, in the currency most of the money came in. */
function paid(list: readonly Charge[]): {
  currency: string | null;
  kept: Charge[];
  otherCurrencies: number;
} {
  const succeeded = list.filter(
    (charge) => charge.status === "succeeded" && charge.paid !== false,
  );
  const totals = new Map<string, number>();
  for (const charge of succeeded) {
    const code = charge.currency.toLowerCase();
    totals.set(code, (totals.get(code) ?? 0) + charge.amount);
  }
  let currency: string | null = null;
  let largest = 0;
  for (const [code, total] of totals) {
    if (currency === null || total > largest) {
      currency = code;
      largest = total;
    }
  }
  const kept = succeeded.filter(
    (charge) => charge.currency.toLowerCase() === currency,
  );
  return { currency, kept, otherCurrencies: succeeded.length - kept.length };
}

/** A month of one subscription's price, in minor units. */
function monthly(subscription: Subscription, currency: string): number {
  return subscription.items.data.reduce((sum, item) => {
    const price = item.price;
    if (
      !price?.recurring ||
      price.unit_amount == null ||
      price.currency.toLowerCase() !== currency
    ) {
      return sum;
    }
    const every = Math.max(price.recurring.interval_count, 1);
    // How many of its billing periods fit in a month.
    const periodsPerMonth =
      { day: 365 / 12, week: 52 / 12, month: 1, year: 1 / 12 }[
        price.recurring.interval
      ] / every;
    return sum + price.unit_amount * (item.quantity ?? 1) * periodsPerMonth;
  }, 0);
}

async function activeSubscriptions(
  key: string,
  fetchImpl: ProviderFetch,
): Promise<Subscription[] | null> {
  const list: Subscription[] = [];
  let after: string | undefined;
  for (let page = 0; page < MAX_SUBSCRIPTION_PAGES; page += 1) {
    const query = new URLSearchParams({
      status: "active",
      limit: String(PAGE),
    });
    if (after) {
      query.set("starting_after", after);
    }
    let raw: JsonValue;
    try {
      raw = await getJson(fetchImpl, `${API}/subscriptions?${query}`, {
        Authorization: `Bearer ${key}`,
      });
    } catch (error) {
      // A key without Subscriptions access simply has no MRR to read.
      if (error instanceof ProviderError && error.kind === "rejected") {
        return null;
      }
      throw error;
    }
    const body = subscriptionPageSchema.safeParse(raw);
    if (!body.success) {
      return null;
    }
    list.push(...body.data.data);
    after = body.data.data.at(-1)?.id;
    if (!body.data.has_more || !after) {
      break;
    }
  }
  return list;
}

export interface StripeReading {
  readonly checks: ProjectCheck[];
  /** Things worth telling the person that are not failures. */
  readonly notes: string[];
}

/**
 * The last 30 days of one Stripe account as Results on one project: revenue
 * (succeeded charges minus refunds), paying customers, and MRR when there are
 * active subscriptions.
 */
export async function readStripe(input: {
  key: string;
  repo: string;
  now: Date;
  fetchImpl?: ProviderFetch | undefined;
}): Promise<StripeReading> {
  const fetchImpl = input.fetchImpl ?? fetch;
  const runAt = input.now.toISOString();
  const since = Math.floor((input.now.getTime() - 30 * DAY_MS) / 1000);
  const { list, capped } = await charges(input.key, since, fetchImpl);
  const { currency, kept, otherCurrencies } = paid(list);
  const notes: string[] = [];
  if (otherCurrencies > 0) {
    notes.push(
      `${otherCurrencies} charges in other currencies were left out of the totals.`,
    );
  }
  const base = {
    repo: input.repo,
    runAt,
    runBy: "Stripe",
    simulated: false,
  } as const;
  const count = `${kept.length}${capped ? "+" : ""} charge${kept.length === 1 && !capped ? "" : "s"}`;
  const source = `Stripe · ${count}`;
  const refunded = kept.reduce(
    (sum, charge) => sum + charge.amount_refunded,
    0,
  );
  const net = kept.reduce(
    (sum, charge) => sum + charge.amount - charge.amount_refunded,
    0,
  );
  const checks: ProjectCheck[] = [];
  const code = currency ?? "";
  const revenue = currency ? majorUnits(net, currency) : 0;
  checks.push({
    ...base,
    analysis: "stripe-revenue",
    label: "Revenue",
    verdict: currency ? moneyWords(revenue, currency).slice(0, 24) : "No sales",
    tone: revenue > 0 ? "yes" : "if",
    measure: { value: revenue, unit: code.toUpperCase(), better: "higher" },
    detail: currency
      ? `${moneyWords(revenue, currency)} kept in the last 30 days from ${kept.length} successful ${kept.length === 1 ? "charge" : "charges"}${refunded > 0 ? `, after ${moneyWords(majorUnits(refunded, currency), currency)} refunded` : ""}.${capped ? " Stripe has more charges than were read; the total is a floor." : ""}`
      : "No successful charges in the last 30 days.",
    source,
  });
  const customers = new Set(
    kept
      .filter((charge) => charge.amount - charge.amount_refunded > 0)
      .map(
        (charge) =>
          charge.customer ??
          charge.billing_details?.email ??
          charge.receipt_email ??
          charge.id,
      ),
  );
  checks.push({
    ...base,
    analysis: "stripe-customers",
    label: "Customers",
    verdict: `${customers.size} paying`,
    tone: customers.size > 0 ? "yes" : "if",
    measure: { value: customers.size, unit: "", better: "higher" },
    detail: `${customers.size} ${customers.size === 1 ? "customer" : "customers"} paid in the last 30 days and kept it. A charge with no customer on it counts by its email.`,
    source,
  });
  if (currency) {
    const subscriptions = await activeSubscriptions(input.key, fetchImpl);
    const recurring = subscriptions?.filter(
      (subscription) => monthly(subscription, currency) > 0,
    );
    if (recurring && recurring.length > 0) {
      const mrr = majorUnits(
        recurring.reduce(
          (sum, subscription) => sum + monthly(subscription, currency),
          0,
        ),
        currency,
      );
      checks.push({
        ...base,
        analysis: "stripe-mrr",
        label: "MRR",
        verdict: moneyWords(mrr, currency).slice(0, 24),
        tone: "yes",
        measure: { value: mrr, unit: code.toUpperCase(), better: "higher" },
        detail: `${moneyWords(mrr, currency)} a month from ${recurring.length} active ${recurring.length === 1 ? "subscription" : "subscriptions"}, each priced at its monthly share.`,
        source: `Stripe · ${recurring.length} ${recurring.length === 1 ? "subscription" : "subscriptions"}`,
      });
    }
  }
  return { checks, notes };
}

/** Proves a key works and can read charges, without keeping anything. */
export async function verifyStripe(
  key: string,
  fetchImpl: ProviderFetch = fetch,
): Promise<void> {
  try {
    await getJson(fetchImpl, `${API}/charges?limit=1`, {
      Authorization: `Bearer ${key}`,
    });
  } catch (error) {
    if (error instanceof ProviderError && error.kind === "rejected") {
      throw new ProviderError(
        "rejected",
        "Stripe didn't accept that key, or it can't read Charges. Check it is a restricted key with read access to Charges.",
        error.status,
      );
    }
    throw error;
  }
}
