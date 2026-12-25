import type { EventInput } from "@buffalo/schema";
import { z } from "zod";

import {
  fetchJson,
  FIRST_READ_DAYS,
  KeyRefused,
  SourceReadFailed,
  type ConnectorDeps,
  type KeyConnectorDef,
} from "./types";

import { todayIso } from "@/time/buffaloDate";
import { DAY_MS } from "@/time/duration";

/*
 * Plausible, read with a Stats API key (it can only read). Each finished day
 * becomes one "people reached" measure: the visitors Plausible counted that
 * day. Today is never written, since its number is still moving.
 */

const API = "https://plausible.io/api/v2/query";
const NAME = "Plausible";

const resultSchema = z.looseObject({
  results: z.array(
    z.looseObject({
      dimensions: z.array(z.string()),
      metrics: z.array(z.number()),
    }),
  ),
});

/** example.com from "https://www.example.com/pricing"; null when it isn't a domain. */
export function plausibleSite(raw: string | null): string | null {
  const text = (raw ?? "").trim().toLowerCase();
  if (!text) {
    return null;
  }
  let host: string;
  try {
    host = new URL(/^https?:\/\//u.test(text) ? text : `https://${text}`)
      .hostname;
  } catch {
    return null;
  }
  return /^(?:[a-z0-9-]+\.)+[a-z]{2,}$/u.test(host) ? host : null;
}

async function query(
  deps: ConnectorDeps,
  key: string,
  site: string,
  /** A span of days, by day; null for today as one number. */
  range: readonly [string, string] | null,
): Promise<z.infer<typeof resultSchema>> {
  const { status, body } = await fetchJson(
    deps,
    API,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        site_id: site,
        metrics: ["visitors"],
        date_range: range ?? "day",
        dimensions: range ? ["time:day"] : [],
      }),
    },
    NAME,
  );
  if (status === 401) {
    throw new SourceReadFailed(
      "reconnect",
      "Plausible no longer accepts this key. Make a new Stats API key and connect again.",
    );
  }
  if (status === 400 || status === 403 || status === 404) {
    throw new SourceReadFailed(
      "failing",
      `Plausible has no site called ${site} for this key. Check the site name in Plausible.`,
    );
  }
  if (status < 200 || status >= 300) {
    throw new SourceReadFailed(
      "failing",
      "Plausible didn't answer. We'll try again tonight.",
    );
  }
  const parsed = resultSchema.safeParse(body);
  if (!parsed.success) {
    throw new SourceReadFailed(
      "failing",
      "Plausible answered in a way we couldn't read. We'll try again tonight.",
    );
  }
  return parsed.data;
}

function shortDay(day: string): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(Date.parse(`${day}T12:00:00Z`));
}

export const plausibleConnector: KeyConnectorDef = {
  connector: "plausible",
  name: NAME,
  fills: ["People reached"],
  howTo:
    "In Plausible, open Settings, API keys, and create a Stats API key. Then name the site as Plausible lists it.",
  needsSite: true,
  async identify(key, rawSite, deps) {
    const site = plausibleSite(rawSite);
    if (!site) {
      throw new KeyRefused(
        "Name the site as Plausible lists it, like example.com.",
      );
    }
    try {
      await query(deps, key, site, null);
    } catch (error) {
      if (error instanceof SourceReadFailed) {
        throw new KeyRefused(error.reason);
      }
      throw error;
    }
    return { ref: `plausible/${site}`, label: `${site} visitors` };
  },
  async read(key, rawSite, cursor, now, deps) {
    const site = plausibleSite(rawSite);
    if (!site) {
      throw new SourceReadFailed(
        "reconnect",
        "This source has no site name. Connect it again.",
      );
    }
    const yesterday = todayIso(new Date(now.getTime() - DAY_MS));
    const last = z.string().safeParse(cursor["lastDay"]).data ?? null;
    const from = last
      ? new Date(Date.parse(`${last}T12:00:00Z`) + DAY_MS)
          .toISOString()
          .slice(0, 10)
      : todayIso(new Date(now.getTime() - FIRST_READ_DAYS * DAY_MS));
    if (from > yesterday) {
      return { inputs: [], cursor: { lastDay: last ?? yesterday } };
    }
    const { results } = await query(deps, key, site, [from, yesterday]);
    const inputs: EventInput[] = [];
    for (const row of results) {
      const day = row.dimensions[0]?.slice(0, 10);
      const visitors = row.metrics[0];
      if (
        !day ||
        !/^\d{4}-\d{2}-\d{2}$/u.test(day) ||
        day < from ||
        day > yesterday ||
        visitors === undefined ||
        !Number.isFinite(visitors) ||
        visitors < 0
      ) {
        continue;
      }
      inputs.push({
        clientId: `plausible:${site}:${day}`,
        kind: "measure",
        title: `${visitors} ${visitors === 1 ? "person" : "people"} reached on ${shortDay(day)}`,
        // Noon in Buffalo, so the day it counts is the day it lands on.
        at: `${day}T17:00:00.000Z`,
        data: { name: "people reached", value: visitors, unit: "people" },
      });
    }
    return { inputs, cursor: { lastDay: yesterday } };
  },
};
