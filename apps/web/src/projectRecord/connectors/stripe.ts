import { createHash } from "node:crypto";

import type { EventInput } from "@buffalo/schema";
import { z } from "zod";

import {
  fetchJson,
  FIRST_READ_DAYS,
  KeyRefused,
  SourceReadFailed,
  type ConnectorDeps,
  type ConnectorRead,
  type KeyConnectorDef,
  type ReadCursor,
} from "./types";

/*
 * Stripe, read with a restricted key that can only read. Each paid charge is
 * an order the source stands behind, and the number of customers is a
 * measure. A secret key (sk_) can move money, so it is refused before it is
 * ever stored.
 */

const API = "https://api.stripe.com/v1";
const NAME = "Stripe";
const PAGE = 100;
/** Charges a night reads at most; the next night carries on. */
const CHARGE_PAGES = 20;
/** Customers counted at most; past this the count isn't written, not guessed. */
const CUSTOMER_PAGES = 100;
/** Overlap so a charge that settled late is still read. */
const OVERLAP_SECONDS = 2 * 86_400;

/** Currencies Stripe counts in whole units. */
const ZERO_DECIMAL = new Set(
  "bif clp djf gnf jpy kmf krw mga pyg rwf ugx vnd vuv xaf xof xpf".split(" "),
);

const chargeSchema = z.looseObject({
  id: z.string(),
  amount: z.number(),
  currency: z.string(),
  created: z.number(),
  livemode: z.boolean(),
  paid: z.boolean(),
  status: z.string(),
});
const listSchema = z.looseObject({
  data: z.array(z.looseObject({ id: z.string() })),
  has_more: z.boolean(),
});
type StripeList = z.infer<typeof listSchema>;

export function stripeKeyProblem(key: string): string | null {
  if (/^sk_(?:live|test)_/u.test(key)) {
    return "That's a secret key, which can move money. In Stripe, make a restricted key with Read on Charges and Customers, and paste that one.";
  }
  if (/^pk_(?:live|test)_/u.test(key)) {
    return "That's a publishable key, which can't read payments. Make a restricted key with Read on Charges and Customers.";
  }
  if (!/^rk_(?:live|test)_[A-Za-z0-9]{10,}$/u.test(key)) {
    return "That doesn't look like a Stripe restricted key (it starts with rk_live_ or rk_test_).";
  }
  return null;
}

async function get<T>(
  deps: ConnectorDeps,
  key: string,
  path: string,
  schema: z.ZodType<T>,
): Promise<T> {
  const { status, body } = await fetchJson(
    deps,
    `${API}${path}`,
    { headers: { Authorization: `Bearer ${key}` } },
    NAME,
  );
  if (status === 401) {
    throw new SourceReadFailed(
      "reconnect",
      "Stripe no longer accepts this key. Make a new restricted key and connect again.",
    );
  }
  if (status === 403) {
    throw new SourceReadFailed(
      "failing",
      "This key can't read charges or customers. In Stripe, give it Read on Charges and Customers.",
    );
  }
  if (status < 200 || status >= 300) {
    throw new SourceReadFailed(
      "failing",
      "Stripe didn't answer. We'll try again tonight.",
    );
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    throw new SourceReadFailed(
      "failing",
      "Stripe answered in a way we couldn't read. We'll try again tonight.",
    );
  }
  return parsed.data;
}

function money(amount: number, currency: string): number {
  return ZERO_DECIMAL.has(currency.toLowerCase()) ? amount : amount / 100;
}

function moneyWords(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: currency.toUpperCase(),
    }).format(amount);
  } catch {
    return `${amount} ${currency.toUpperCase()}`;
  }
}

async function countCustomers(
  deps: ConnectorDeps,
  key: string,
): Promise<number | null> {
  let count = 0;
  let after: string | null = null;
  for (let page = 0; page < CUSTOMER_PAGES; page += 1) {
    const list: StripeList = await get(
      deps,
      key,
      `/customers?limit=${PAGE}${after ? `&starting_after=${encodeURIComponent(after)}` : ""}`,
      listSchema,
    );
    count += list.data.length;
    if (!list.has_more) {
      return count;
    }
    after = list.data.at(-1)?.id ?? null;
    if (!after) {
      return count;
    }
  }
  return null;
}

export const stripeConnector: KeyConnectorDef = {
  connector: "stripe",
  name: NAME,
  fills: ["Sold", "Customers"],
  howTo:
    "In Stripe, open Developers, API keys, and create a restricted key with Read on Charges and Customers. Nothing else.",
  needsSite: false,
  async identify(key, _site, deps) {
    const problem = stripeKeyProblem(key);
    if (problem) {
      throw new KeyRefused(problem);
    }
    // Reading one charge proves the key works and can read what we need.
    try {
      await get(deps, key, "/charges?limit=1", listSchema);
    } catch (error) {
      if (error instanceof SourceReadFailed) {
        throw new KeyRefused(error.reason);
      }
      throw error;
    }
    const account = await get(
      deps,
      key,
      "/account",
      z.looseObject({ id: z.string().regex(/^acct_[A-Za-z0-9]+$/u) }),
    ).catch(() => null);
    const live = key.startsWith("rk_live_");
    // Without Read on the account, the key's own fingerprint names it.
    const id =
      account?.id ??
      `key-${createHash("sha256").update(key).digest("hex").slice(0, 16)}`;
    return {
      ref: `stripe/${id}${live ? "" : "/test"}`,
      label: live ? "Stripe" : "Stripe (test mode)",
    };
  },
  async read(
    key,
    _site,
    cursor: ReadCursor,
    now,
    deps,
  ): Promise<ConnectorRead> {
    const readUpTo = z.number().safeParse(cursor["chargesAfter"]).data;
    const since =
      readUpTo === undefined
        ? Math.floor(now.getTime() / 1000) - FIRST_READ_DAYS * 86_400
        : readUpTo - OVERLAP_SECONDS;
    const inputs: EventInput[] = [];
    let newest = readUpTo ?? since;
    let after: string | null = null;
    for (let page = 0; page < CHARGE_PAGES; page += 1) {
      const list: StripeList = await get(
        deps,
        key,
        `/charges?limit=${PAGE}&created[gte]=${since}${after ? `&starting_after=${encodeURIComponent(after)}` : ""}`,
        listSchema,
      );
      for (const raw of list.data) {
        const charge = chargeSchema.safeParse(raw).data;
        if (!charge || !charge.paid || charge.status !== "succeeded") {
          continue;
        }
        const amount = money(charge.amount, charge.currency);
        newest = Math.max(newest, charge.created);
        inputs.push({
          clientId: `stripe:charge:${charge.id}`,
          kind: "order",
          title: `A payment of ${moneyWords(amount, charge.currency)}${charge.livemode ? "" : " (test mode)"}`,
          at: new Date(charge.created * 1000).toISOString(),
          data: {
            amount,
            currency: charge.currency.toUpperCase(),
            live: charge.livemode,
          },
        });
      }
      if (!list.has_more) {
        break;
      }
      after = list.data.at(-1)?.id ?? null;
      if (!after) {
        break;
      }
    }
    const customers = await countCustomers(deps, key);
    if (customers !== null && cursor["customers"] !== customers) {
      inputs.push({
        clientId: `stripe:customers:${customers}:${now.toISOString().slice(0, 10)}`,
        kind: "measure",
        title: `${customers} ${customers === 1 ? "customer" : "customers"} in Stripe`,
        data: { name: "customers", value: customers, unit: "" },
      });
    }
    if (customers === null) {
      return { inputs, cursor: { chargesAfter: newest } };
    }
    return { inputs, cursor: { chargesAfter: newest, customers } };
  },
};
