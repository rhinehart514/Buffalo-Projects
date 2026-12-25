import { createHash, randomBytes } from "node:crypto";

import type { EventInput } from "@buffalo/schema";
import { z } from "zod";

import {
  fetchJson,
  FIRST_READ_DAYS,
  KeyRefused,
  moneyWords,
  SourceReadFailed,
  type ConnectorDeps,
  type ConnectorRead,
  type SignInConnectorDef,
} from "./types";

import {
  addDays,
  buffaloEpoch,
  calendarDay,
  dayNumber,
} from "@/time/buffaloDate";
import { DAY_MS } from "@/time/duration";

/*
 * Square, connected by the seller signing in at Square (OAuth with PKCE) and
 * read through its Reporting API, which answers with totals: what a day took
 * and how many orders it was. We never ask for a customer, a card, an item
 * or who was at the till, so none of that reaches this server.
 *
 * https://developer.squareup.com/docs/oauth-api/overview
 * https://developer.squareup.com/docs/reporting-api/overview
 */

const HOST = "https://connect.squareup.com";
const NAME = "Square";
/**
 * The fewest that work: the sales totals, and the merchant's id and currency.
 * Neither can write.
 */
const SCOPES = ["REPORTING_READ", "MERCHANT_PROFILE_READ"] as const;
/** Square's access lasts 30 days and asks to be renewed within 7. */
const RENEW_AFTER_MS = 6 * DAY_MS;
/** A long query answers "Continue wait": ask again after each of these. */
const WAITS_MS = [1_000, 2_000, 4_000, 6_000] as const;
/** Refunded orders looked at in one read, at most. */
const REFUNDED_ORDERS = 5_000;

type Env = Readonly<Record<string, string | undefined>>;

/** The app Buffalo Projects registered at Square, or null until it exists. */
export function squareApp(
  env: Env = process.env,
): { id: string; secret: string } | null {
  const id = env["SQUARE_APPLICATION_ID"]?.trim();
  const secret = env["SQUARE_APPLICATION_SECRET"]?.trim();
  return id && secret ? { id, secret } : null;
}

/** What we hold for one seller, sealed whole: both tokens and what they name. */
const heldSchema = z
  .object({
    access: z.string().min(1).max(1024),
    refresh: z.string().min(1).max(1024),
    renewedAt: z.string(),
    merchant: z.string().regex(/^[A-Za-z0-9_-]{1,64}$/u),
    currency: z.string().regex(/^[A-Z]{3}$/u),
  })
  .strict();
type Held = z.infer<typeof heldSchema>;

const RECONNECT =
  "Square no longer lets us read this account. Sign in at Square again to keep reading.";
const TONIGHT = "Square didn't answer. We'll try again tonight.";

function heldIn(key: string): Held {
  try {
    return heldSchema.parse(JSON.parse(key));
  } catch {
    throw new SourceReadFailed("reconnect", RECONNECT);
  }
}

/** A state, a PKCE verifier, and where to send the person with them. */
export function squareSignIn(app: { id: string }): {
  state: string;
  verifier: string;
  url: string;
} {
  const state = randomBytes(32).toString("base64url");
  const verifier = randomBytes(48).toString("base64url");
  const url = new URL(`${HOST}/oauth2/authorize`);
  url.search = new URLSearchParams({
    client_id: app.id,
    scope: SCOPES.join(" "),
    // Ask who they are even when a till is already signed in on this device.
    session: "false",
    state,
    code_challenge: createHash("sha256").update(verifier).digest("base64url"),
  }).toString();
  return { state, verifier, url: url.toString() };
}

const tokenSchema = z.looseObject({
  access_token: z.string().min(1).max(1024),
  refresh_token: z.string().min(1).max(1024),
  merchant_id: z.string().optional(),
});

async function token(
  deps: ConnectorDeps,
  body: Record<string, string>,
): Promise<{ status: number; body: z.infer<typeof tokenSchema> | null }> {
  const answer = await fetchJson(
    deps,
    `${HOST}/oauth2/token`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    },
    NAME,
  );
  const ok = answer.status >= 200 && answer.status < 300;
  return {
    status: answer.status,
    body: ok ? (tokenSchema.safeParse(answer.body).data ?? null) : null,
  };
}

/** Only these two are read out of the answer: the business's name is not. */
const merchantSchema = z.object({
  merchant: z.object({
    id: z.string().min(1),
    currency: z.string().regex(/^[A-Z]{3}$/u),
  }),
});

/**
 * Trade the code Square sent the person back with for what we hold, and learn
 * which one account it names. Refused in plain words when it can't be read.
 */
export async function squareFromCode(
  input: { code: string; verifier: string },
  now: Date,
  deps: ConnectorDeps = {},
): Promise<{ key: string; ref: string; label: string }> {
  const app = squareApp();
  if (!app) {
    throw new KeyRefused("Square can't be connected here yet.");
  }
  const traded = await token(deps, {
    client_id: app.id,
    grant_type: "authorization_code",
    code: input.code,
    code_verifier: input.verifier,
  });
  if (!traded.body) {
    throw new KeyRefused(
      "Square didn't finish the sign-in. Nothing was connected.",
    );
  }
  const { access_token: access, refresh_token: refresh } = traded.body;
  const answer = await fetchJson(
    deps,
    `${HOST}/v2/merchants/me`,
    { headers: { Authorization: `Bearer ${access}` } },
    NAME,
  ).catch(() => null);
  const merchant =
    answer?.status === 200
      ? merchantSchema.safeParse(answer.body).data?.merchant
      : undefined;
  const held = heldSchema.safeParse({
    access,
    refresh,
    renewedAt: now.toISOString(),
    merchant: merchant?.id,
    currency: merchant?.currency,
  }).data;
  if (!held) {
    // Nothing is kept, so what Square just gave us ends there too.
    await endAt({ access_token: access }, true, deps).catch(() => undefined);
    throw new KeyRefused(
      "Square didn't say which account that is. Nothing was connected.",
    );
  }
  return {
    key: JSON.stringify(held),
    ref: `square/${held.merchant}`,
    label: NAME,
  };
}

async function endAt(
  what: { access_token: string } | { merchant_id: string },
  whole: boolean,
  deps: ConnectorDeps,
): Promise<void> {
  const app = squareApp();
  if (!app) {
    throw new Error("Square isn't set up here");
  }
  const { status } = await fetchJson(
    deps,
    `${HOST}/oauth2/revoke`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Client ${app.secret}`,
      },
      body: JSON.stringify({
        client_id: app.id,
        ...what,
        revoke_only_access_token: !whole,
      }),
    },
    NAME,
  );
  // 404: Square has no such token, so it had already ended.
  if ((status < 200 || status >= 300) && status !== 404) {
    throw new Error(`Square answered ${status}`);
  }
}

const loadSchema = z.looseObject({
  data: z
    .array(z.record(z.string(), z.union([z.string(), z.number(), z.null()])))
    .optional(),
  error: z.string().optional(),
});
type Row = Readonly<Record<string, string | number | null>>;

const DAY = "Sales.local_reporting_timestamp";
const NET = "Sales.net_sales";
const REFUNDS = "Sales.refunds_by_amount_amount";
const RETURNS = "Sales.itemized_returns";
const ORDERS = "Sales.top_line_product_sales_count";
const ORDER_ID = "Sales.order_id";

const pause = (ms: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });

/** The parts of Square's report question we ask with. */
interface ReportQuery {
  readonly measures: readonly string[];
  readonly dimensions?: readonly string[];
  readonly timeDimensions: readonly object[];
  readonly filters?: readonly object[];
  readonly limit: number;
}

async function load(
  deps: ConnectorDeps,
  access: string,
  query: ReportQuery,
): Promise<readonly Row[]> {
  for (let attempt = 0; ; attempt += 1) {
    const { status, body } = await fetchJson(
      deps,
      `${HOST}/reporting/v1/load`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${access}`,
        },
        body: JSON.stringify({ query }),
      },
      NAME,
    );
    if (status === 401 || status === 403) {
      throw new SourceReadFailed("reconnect", RECONNECT);
    }
    if (status < 200 || status >= 300) {
      throw new SourceReadFailed("failing", TONIGHT);
    }
    const answer = loadSchema.safeParse(body).data;
    if (answer?.data) {
      return answer.data;
    }
    const wait = WAITS_MS[attempt];
    if (answer?.error !== "Continue wait" || wait === undefined) {
      throw new SourceReadFailed(
        "failing",
        answer?.error === "Continue wait"
          ? "Square is still adding up the sales. We'll try again tonight."
          : "Square answered in a way we couldn't read. We'll try again tonight.",
      );
    }
    await (deps.wait ?? pause)(wait);
  }
}

/** Square writes money and counts as text ("412.50"); nothing sold is null. */
function amountIn(row: Row, member: string): number {
  const value = Number(row[member] ?? 0);
  if (!Number.isFinite(value)) {
    throw new SourceReadFailed(
      "failing",
      "Square answered in a way we couldn't read. We'll try again tonight.",
    );
  }
  return value;
}

function dayIn(row: Row): string | null {
  return (
    /^\d{4}-\d{2}-\d{2}/u.exec(String(row[`${DAY}.day`] ?? ""))?.[0] ?? null
  );
}

/** What a row took: sales less discounts and returns, less money given back. */
function takingsIn(row: Row): number {
  return amountIn(row, NET) - Math.abs(amountIn(row, REFUNDS));
}

const cents = (amount: number) => Math.round(amount * 100) / 100;

/**
 * How many of each day's orders were given back whole, so they aren't
 * counted. Square's own order number tells one from another here and is
 * dropped with the answer: it is never kept.
 */
async function givenBack(
  deps: ConnectorDeps,
  access: string,
  timeDimensions: readonly object[],
): Promise<Map<string, number>> {
  const orders = new Map<string, Map<string, Row>>();
  for (const filter of [
    { member: REFUNDS, operator: "gt", values: ["0"] },
    { member: RETURNS, operator: "notEquals", values: ["0"] },
  ]) {
    const rows = await load(deps, access, {
      measures: [NET, REFUNDS, RETURNS, ORDERS],
      dimensions: [ORDER_ID],
      timeDimensions,
      filters: [filter],
      limit: REFUNDED_ORDERS,
    });
    for (const row of rows) {
      const id = String(row[ORDER_ID] ?? "");
      const day = dayIn(row);
      if (id && day) {
        const days = orders.get(id) ?? new Map<string, Row>();
        orders.set(id, days.set(day, row));
      }
    }
  }
  const count = new Map<string, number>();
  for (const days of orders.values()) {
    const rows = [...days.values()];
    if (cents(rows.reduce((sum, row) => sum + takingsIn(row), 0)) > 0) {
      continue;
    }
    for (const [day, row] of days) {
      count.set(day, (count.get(day) ?? 0) + amountIn(row, ORDERS));
    }
  }
  return count;
}

export const squareConnector: SignInConnectorDef = {
  connector: "square",
  name: NAME,
  fills: ["Sold"],
  howTo:
    "You sign in at Square and say yes there. We read what each day took and how many orders it was, never who bought or what.",
  async renew(key, now, deps) {
    const held = heldIn(key);
    if (now.getTime() - Date.parse(held.renewedAt) < RENEW_AFTER_MS) {
      return null;
    }
    const app = squareApp();
    if (!app) {
      throw new SourceReadFailed("failing", TONIGHT);
    }
    const { status, body } = await token(deps, {
      client_id: app.id,
      grant_type: "refresh_token",
      refresh_token: held.refresh,
    });
    if (!body) {
      throw status >= 400 && status < 500 && status !== 429
        ? new SourceReadFailed("reconnect", RECONNECT)
        : new SourceReadFailed("failing", TONIGHT);
    }
    return JSON.stringify({
      ...held,
      access: body.access_token,
      refresh: body.refresh_token,
      renewedAt: now.toISOString(),
    } satisfies Held);
  },
  async end(key, whole, deps) {
    const { access, merchant } = heldIn(key);
    // By account when it all ends: that works even after the token ran out.
    await endAt(
      whole ? { merchant_id: merchant } : { access_token: access },
      whole,
      deps,
    );
  },
  /**
   * Every finished day of the last twelve weeks, asked again each night: a
   * refund can come days after the sale, and then that day's total moves.
   * Today isn't over, so it waits.
   */
  async read(key, _site, _cursor, now, deps): Promise<ConnectorRead> {
    const { access, currency } = heldIn(key);
    const last = addDays(calendarDay(now), -1);
    const first = addDays(last, 1 - FIRST_READ_DAYS);
    const timeDimensions = [
      { dimension: DAY, dateRange: [first, last], granularity: "day" },
    ];
    const rows = await load(deps, access, {
      measures: [NET, REFUNDS, ORDERS],
      timeDimensions,
      limit: 1_000,
    });
    const returned = rows.length
      ? await givenBack(deps, access, timeDimensions)
      : new Map<string, number>();
    const inputs: EventInput[] = rows.flatMap((row) => {
      const day = dayIn(row);
      const amount = cents(takingsIn(row));
      if (!day || day < first || day > last || amount <= 0) {
        return [];
      }
      const orders = Math.max(
        0,
        Math.round(amountIn(row, ORDERS) - (returned.get(day) ?? 0)),
      );
      return [
        {
          clientId: `square:day:${day}`,
          kind: "order" as const,
          title: `${moneyWords(amount, currency)} from ${orders} ${orders === 1 ? "order" : "orders"}`,
          at: new Date(buffaloEpoch(day, "12:00")).toISOString(),
          data: { amount, currency, live: true, orders },
        },
      ];
    });
    const covers = Array.from(
      { length: dayNumber(last) - dayNumber(first) + 1 },
      (_, i) => `square:day:${addDays(first, i)}`,
    );
    return { inputs, cursor: { through: last }, covers };
  },
};
