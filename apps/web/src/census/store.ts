import { createHmac } from "node:crypto";

import { FieldValue } from "firebase-admin/firestore";

import {
  censusView,
  isGoogleSearch,
  referrerKey,
  type CensusPing,
  isoWeekOf,
  type WeekReturn,
} from "./policy";
import { CENSUS_COLLECTION, CENSUS_WEEKS_COLLECTION } from "./report";

import { createConfiguredProcessSalt } from "@/lib/configuredProcessSalt";
import { proxyAddress } from "@/lib/http/proxyAddress";
import { ipBucket } from "@/lib/ipBucket";
import { adminDb, isFirebaseAdminConfigured } from "@/services/firebaseAdmin";
import { checkRateLimit } from "@/services/http/rateLimit";
import { todayIso } from "@/time/buffaloDate";

const censusKey = createConfiguredProcessSalt("JOB_REPORT_IP_SALT");

/**
 * Today's key for a connection: a keyed hash of the day and the address's
 * bucket. The day is inside the hash, so the same person tomorrow is a new
 * key and nothing links one day's visitors to the next. The limiter keeps
 * only a hash of this, and drops it within a day.
 */
export function visitorOfDay(
  address: string,
  date: string,
  key: string,
): string {
  return createHmac("sha256", key)
    .update(`${date}|${ipBucket(address)}`)
    .digest("base64url")
    .slice(0, 32);
}

export interface CensusIncrement {
  date: string;
  section: string;
  landing: boolean;
  referrer: string | null;
  campaign: string | null;
  bot: boolean;
  newVisitor: boolean;
}

/** A day document's counters, each a Firestore increment. */
export type CensusFields = Map<string, FieldValue | string>;

/** The day document's fields to add, one page view at a time. */
export function censusFields(increment: CensusIncrement): CensusFields {
  const one = FieldValue.increment(1);
  const fields: CensusFields = new Map([["date", increment.date]]);
  if (increment.bot) {
    fields.set("bots", one);
    return fields;
  }
  fields.set("views", one);
  fields.set(`sections.${increment.section}`, one);
  fields.set("updatedAt", FieldValue.serverTimestamp());
  if (increment.newVisitor) {
    fields.set("visitors", one);
  }
  if (increment.landing) {
    // A visit's first page names who sent it, so visits by site add up.
    fields.set(`landings.${referrerKey(increment.referrer)}`, one);
    if (increment.campaign) {
      fields.set(`campaigns.${increment.campaign}`, one);
    }
    if (isGoogleSearch(increment.referrer)) {
      fields.set("googleLandings", one);
    }
  }
  return fields;
}

/** "sections.jobs" becomes { sections: { jobs } }, for a merging set. */
export function nestedFields(fields: CensusFields) {
  const nested = new Map<
    string,
    FieldValue | string | Map<string, FieldValue | string>
  >();
  for (const [path, value] of fields) {
    const [head, tail] = path.split(".", 2);
    if (!head) {
      continue;
    }
    if (tail === undefined) {
      nested.set(head, value);
      continue;
    }
    const inner = nested.get(head);
    const group =
      inner instanceof Map ? inner : new Map<string, FieldValue | string>();
    group.set(tail, value);
    nested.set(head, group);
  }
  return Object.fromEntries(
    [...nested].map(([key, value]) => [
      key,
      value instanceof Map ? Object.fromEntries(value) : value,
    ]),
  );
}

/** One visitor's first page of a week: +1 visitor, +1 for how they came back. */
export function censusWeekFields(week: string, kind: WeekReturn): CensusFields {
  const one = FieldValue.increment(1);
  return new Map<string, FieldValue | string>([
    ["week", week],
    ["visitors", one],
    [`returns.${kind}`, one],
    ["updatedAt", FieldValue.serverTimestamp()],
  ]);
}

export interface CensusDependencies {
  configured: () => boolean;
  address: (request: Request) => string;
  key: () => string;
  today: () => string;
  check: typeof checkRateLimit;
  write: (date: string, fields: CensusFields) => Promise<void>;
  writeWeek: (week: string, fields: CensusFields) => Promise<void>;
}

export const censusDependencies: CensusDependencies = {
  configured: isFirebaseAdminConfigured,
  address: (request) => proxyAddress(request),
  key: () => censusKey(),
  today: () => todayIso(),
  check: checkRateLimit,
  write: async (date, fields) => {
    await adminDb
      .collection(CENSUS_COLLECTION)
      .doc(date)
      .set(nestedFields(fields), { merge: true });
  },
  writeWeek: async (week, fields) => {
    await adminDb
      .collection(CENSUS_WEEKS_COLLECTION)
      .doc(week)
      .set(nestedFields(fields), { merge: true });
  },
};

export type CensusOutcome = "counted" | "bot" | "over-budget" | "off";

/**
 * Counts one page view. The first view from a connection on a day adds a
 * visitor; a connection past its daily budget stops counting, so a script
 * can't inflate the total.
 */
export async function recordCensus(
  ping: CensusPing,
  request: Request,
  deps: CensusDependencies = censusDependencies,
): Promise<CensusOutcome> {
  if (!deps.configured()) {
    return "off";
  }
  const view = censusView(ping);
  const date = deps.today();
  if (view.bot) {
    await deps.write(date, censusFields({ ...view, date, newVisitor: false }));
    return "bot";
  }
  const address = deps.address(request);
  const visitor = visitorOfDay(address, date, deps.key());
  const budget = await deps.check("census.visitor-day-views", visitor);
  if (!budget.allowed) {
    return "over-budget";
  }
  const first = await deps.check("census.visitor-day", `${date}|${visitor}`);
  await deps.write(
    date,
    censusFields({ ...view, date, newVisitor: first.allowed }),
  );
  if (view.week) {
    // A household's few browsers count; clearing storage over and over doesn't.
    const weekly = await deps.check("census.visitor-week", visitor);
    if (weekly.allowed) {
      const week = isoWeekOf(date);
      await deps.writeWeek(week, censusWeekFields(week, view.week));
    }
  }
  return "counted";
}
