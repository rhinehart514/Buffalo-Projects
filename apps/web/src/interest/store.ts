import "server-only";

import type { DocumentData, Firestore } from "firebase-admin/firestore";
import { z } from "zod";

import {
  INTEREST_DAYS,
  interestExpired,
  interestSchema,
  levelFits,
  targetKey,
  type ExpressInterestInput,
  type Interest,
  type InterestTarget,
  type OrganizationInterest,
} from "./contracts";

import { BuildInvalid } from "@/lib/operationErrors";
import { adminDb } from "@/services/firebaseAdmin";
import { DAY_MS } from "@/time/duration";

// interests/{kind}:{targetId}_{uid}   one document per person per target
// Each document also carries `organizationId` at the top level so an
// Organization's summary is one equality query. Account deletion removes a
// person's interests by `uid` (account/deletion.ts).
//
// Interest is only ever written by the person, from a button. A page view
// never creates or changes one.

const interests = (db: Firestore) => db.collection("interests");
const docId = (target: Pick<InterestTarget, "kind" | "id">, uid: string) =>
  `${targetKey(target)}_${uid}`;

interface Options {
  db?: Firestore;
  now?: Date;
}

type TargetRef = Pick<InterestTarget, "kind" | "id">;

function expiry(now: Date): string {
  return new Date(now.getTime() + INTEREST_DAYS * DAY_MS).toISOString();
}

function parse(data: DocumentData | undefined): Interest | null {
  const parsed = interestSchema.safeParse(data);
  return parsed.success ? parsed.data : null;
}

function stored(interest: Interest) {
  return { ...interest, organizationId: interest.target.organizationId };
}

/** Say "I'm interested" (or follow, or ask to be told). Saying it again updates it and restarts the 90 days. */
export async function expressInterest(
  uid: string,
  input: ExpressInterestInput,
  { db = adminDb, now = new Date() }: Options = {},
): Promise<Interest> {
  if (!levelFits(input.target.kind, input.level)) {
    throw new BuildInvalid("That isn't available for this kind of thing.");
  }
  const ref = interests(db).doc(docId(input.target, uid));
  const existing = parse((await ref.get()).data());
  const interest: Interest = {
    uid,
    target: input.target,
    level: input.level,
    shared: input.shared,
    note: input.note,
    label: input.label,
    href: input.href,
    createdAt:
      existing && !interestExpired(existing, now)
        ? existing.createdAt
        : now.toISOString(),
    expiresAt: expiry(now),
  };
  await ref.set(stored(interest));
  return interest;
}

export async function withdrawInterest(
  uid: string,
  target: TargetRef,
  { db = adminDb }: Options = {},
): Promise<void> {
  await interests(db).doc(docId(target, uid)).delete();
}

/** Start the 90 days again, changing nothing else. Null when there is nothing live to renew. */
export async function renewInterest(
  uid: string,
  target: TargetRef,
  { db = adminDb, now = new Date() }: Options = {},
): Promise<Interest | null> {
  const ref = interests(db).doc(docId(target, uid));
  const existing = parse((await ref.get()).data());
  if (!existing || interestExpired(existing, now)) {
    return null;
  }
  const renewed = { ...existing, expiresAt: expiry(now) };
  await ref.set(stored(renewed));
  return renewed;
}

/** One person's live interests, newest first. */
export async function listInterests(
  uid: string,
  { db = adminDb, now = new Date() }: Options = {},
): Promise<Interest[]> {
  const snapshot = await interests(db).where("uid", "==", uid).get();
  return snapshot.docs
    .flatMap((doc) => {
      const interest = parse(doc.data());
      return interest && !interestExpired(interest, now) ? [interest] : [];
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/** The person's own live interest in each target, by `kind:id`. */
export async function interestsFor(
  uid: string,
  targets: readonly TargetRef[],
  { db = adminDb, now = new Date() }: Options = {},
): Promise<Record<string, Interest>> {
  const found = await Promise.all(
    targets.map(async (target) =>
      parse((await interests(db).doc(docId(target, uid)).get()).data()),
    ),
  );
  return Object.fromEntries(
    found.flatMap((interest) =>
      interest && !interestExpired(interest, now)
        ? [[targetKey(interest.target), interest] as const]
        : [],
    ),
  );
}

/**
 * What an Organization's team may see: followers, and per role or event the
 * count of people who asked to be told and who said they're interested. A
 * person's name and note appear only when they shared them and are still live.
 */
export async function summarizeInterest(
  organizationId: string,
  name: (uid: string) => Promise<string>,
  { db = adminDb, now = new Date() }: Options = {},
): Promise<OrganizationInterest> {
  const snapshot = await interests(db)
    .where("organizationId", "==", organizationId)
    .get();
  const live = snapshot.docs.flatMap((doc) => {
    const interest = parse(doc.data());
    return interest && !interestExpired(interest, now) ? [interest] : [];
  });
  const summary: OrganizationInterest = { followers: 0, perTarget: {} };
  const shared: { key: string; interest: Interest }[] = [];
  for (const interest of live) {
    if (interest.level === "follow") {
      summary.followers += 1;
      continue;
    }
    const key = targetKey(interest.target);
    const entry = (summary.perTarget[key] ??= {
      notify: 0,
      interested: 0,
      named: [],
    });
    if (interest.level === "notify") {
      entry.notify += 1;
    } else {
      entry.interested += 1;
    }
    if (interest.shared) {
      shared.push({ key, interest });
    }
  }
  await Promise.all(
    shared.map(async ({ key, interest }) => {
      const person = (await name(interest.uid).catch(() => "")).trim();
      summary.perTarget[key]?.named.push({
        name: person || "Someone in Buffalo",
        note: interest.note,
      });
    }),
  );
  return summary;
}

// builders/{uid}/privateContext/interestNotified   what the alert digest has already told this person about their "notify" interests

const notifiedDoc = (uid: string, db: Firestore) =>
  db
    .collection("builders")
    .doc(uid)
    .collection("privateContext")
    .doc("interestNotified");

const NOTIFIED_IDS_MAX = 50;

const notifiedSchema = z.object({
  /** Listing ids already told, by `kind:id` of the interest. */
  sent: z.record(z.string(), z.array(z.string())).default({}),
  /** Ledger time the person's interests were last checked through. */
  checkedThrough: z.iso.datetime().nullable().default(null),
});
export type InterestNotified = z.infer<typeof notifiedSchema>;

export const NOTHING_NOTIFIED: InterestNotified = {
  sent: {},
  checkedThrough: null,
};

/** Everyone's live "notify" interests, for the alert digest. */
export async function listNotifyInterests({
  db = adminDb,
  now = new Date(),
}: Options = {}): Promise<Interest[]> {
  const snapshot = await interests(db).where("level", "==", "notify").get();
  return snapshot.docs.flatMap((doc) => {
    const interest = parse(doc.data());
    return interest && !interestExpired(interest, now) ? [interest] : [];
  });
}

export async function readInterestNotified(
  uid: string,
  db: Firestore = adminDb,
): Promise<InterestNotified> {
  const parsed = notifiedSchema.safeParse(
    (await notifiedDoc(uid, db).get()).data(),
  );
  return parsed.success ? parsed.data : NOTHING_NOTIFIED;
}

/** Remember what was told, only for interests still live, so the doc never outgrows them. */
export async function markInterestNotified(
  uid: string,
  notified: InterestNotified,
  liveKeys: ReadonlySet<string>,
  db: Firestore = adminDb,
): Promise<void> {
  const sent = Object.fromEntries(
    Object.entries(notified.sent)
      .filter(([key]) => liveKeys.has(key))
      .map(([key, ids]) => [key, ids.slice(-NOTIFIED_IDS_MAX)]),
  );
  await notifiedDoc(uid, db).set({
    sent,
    checkedThrough: notified.checkedThrough,
  });
}
