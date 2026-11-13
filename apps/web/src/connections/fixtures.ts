// Response shapes recorded from the providers' documented APIs, trimmed to the
// fields the readers use. No test here touches the network.

import type { JsonValue, ProviderFetch } from "./providerHttp";

export const NOW = new Date("2026-11-13T12:00:00.000Z");
const day = (n: number) => Math.floor(NOW.getTime() / 1000) - n * 86_400;

interface ChargeFields {
  status: string;
  paid: boolean;
  amount_refunded: number;
  currency: string;
  customer: string | null;
  billing_details: { email: string };
}

export const charge = (
  id: string,
  amount: number,
  extra: Partial<ChargeFields> = {},
) => ({
  id,
  object: "charge",
  status: "succeeded",
  paid: true,
  amount,
  amount_refunded: 0,
  currency: "usd",
  customer: `cus_${id}`,
  created: day(3),
  ...extra,
});

export const stripeCharges = {
  object: "list",
  has_more: false,
  data: [
    charge("ch_1", 4900),
    charge("ch_2", 4900, { customer: "cus_ch_1" }),
    charge("ch_3", 12000, { amount_refunded: 2000 }),
    charge("ch_4", 3000, { status: "failed", paid: false }),
    charge("ch_5", 1500, { currency: "eur" }),
    charge("ch_6", 900, {
      customer: null,
      billing_details: { email: "a@b.co" },
    }),
  ],
};

export const stripeSubscriptions = {
  object: "list",
  has_more: false,
  data: [
    {
      id: "sub_1",
      status: "active",
      items: {
        data: [
          {
            quantity: 2,
            price: {
              unit_amount: 2900,
              currency: "usd",
              recurring: { interval: "month", interval_count: 1 },
            },
          },
        ],
      },
    },
    {
      id: "sub_2",
      status: "active",
      items: {
        data: [
          {
            quantity: 1,
            price: {
              unit_amount: 120000,
              currency: "usd",
              recurring: { interval: "year", interval_count: 1 },
            },
          },
        ],
      },
    },
  ],
};

export const vercelProjects = {
  projects: [
    {
      id: "prj_1",
      name: "buffalo-app",
      link: { type: "github", org: "me", repo: "app" },
      targets: { production: { alias: ["app.example.com"] } },
    },
    {
      id: "prj_2",
      name: "marketing",
      link: null,
      alias: [{ domain: "www.shop.example" }],
    },
  ],
};

const deploy = (state: string, hoursAgo: number, target = "production") => ({
  uid: `dpl_${state}_${hoursAgo}`,
  state,
  readyState: state,
  created: NOW.getTime() - hoursAgo * 3_600_000,
  target,
});

export const vercelLatest = { deployments: [deploy("READY", 5)] };
export const vercelWeek = {
  deployments: [
    deploy("READY", 5),
    deploy("ERROR", 30, "preview"),
    deploy("ERROR", 50),
    deploy("READY", 70),
  ],
};
export const vercelTimeseries = {
  data: [
    { key: "2026-11-11", total: 40, devices: 12 },
    { key: "2026-11-12", total: 55, devices: 20 },
  ],
};

type Answer = Response | { [key: string]: JsonValue };

/** A fetch that answers by address, and says which addresses were asked. */
export function routed(
  routes: Record<string, Answer | ((url: URL) => Answer)>,
): {
  fetchImpl: ProviderFetch;
  asked: URL[];
  headers: Headers[];
} {
  const asked: URL[] = [];
  const headers: Headers[] = [];
  const fetchImpl: ProviderFetch = (input, init) => {
    const url = new URL(new Request(input).url);
    asked.push(url);
    headers.push(new Headers(init?.headers));
    const match = Object.entries(routes).find(([path]) =>
      `${url.host}${url.pathname}`.endsWith(path),
    );
    if (!match) {
      return Promise.resolve(new Response("{}", { status: 404 }));
    }
    const route = match[1];
    const answer = route instanceof Function ? route(url) : route;
    return Promise.resolve(
      answer instanceof Response
        ? answer
        : new Response(JSON.stringify(answer), {
            status: 200,
            headers: { "content-type": "application/json" },
          }),
    );
  };
  return { fetchImpl, asked, headers };
}
