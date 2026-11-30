import "server-only";

import { createHash } from "node:crypto";

import type { DocumentData, Firestore } from "firebase-admin/firestore";
import { z } from "zod";

import {
  waitlistEntrySchema,
  type JoinSource,
  type Making,
  type Prior,
  type WaitlistEntry,
} from "./contracts";
import { createWaitlistLeaveToken, waitlistLeavePath } from "./emailsLeave";
import {
  createWaitlistNotices,
  waitlistEmailsOn,
  type WaitlistNotices,
} from "./notices";
import {
  betaCodesFrom,
  codeAdmittedBy,
  DEFAULT_WAITLIST_OPENED_AT,
  normalizeEmail,
  placesById,
  priorFrom,
  statusOf,
  toIso,
  type PriorAccount,
  type PriorRequest,
  type SeedPlan,
} from "./rules";

import { BuildConflict } from "@/lib/operationErrors";
import { adminAuth, adminDb } from "@/services/firebaseAdmin";
import { configuredMailer } from "@/services/mailer";
import { getSiteUrl } from "@/utils/env";
import { logger } from "@/utils/logger";

// waitlistEntries/{sha256("waitlist:" + email)}   one entry per address
//
// Keyed by the lowercased address so an early-access request seeded before
// its person ever signed in is the same entry they find when they do. `uid`
// is written once the person signs in; account deletion removes the entry by
// `uid` (builders/deletion.ts). Only this file reads or writes the collection
// (scripts/check-architecture-boundaries.mjs). The line is small, so place is
// computed from one read of the whole collection.

const COLLECTION = "waitlistEntries";
const entries = (db: Firestore) => db.collection(COLLECTION);

export interface WaitlistStoreOptions {
  readonly db?: Firestore;
  readonly now?: Date;
  readonly notices?: WaitlistNotices;
  /** Defaults to waitlistOpenedAt(). */
  readonly openedAt?: string;
}

/** When the waitlist opened: WAITLIST_OPENED_AT when it is a time, else the default. */
export function waitlistOpenedAt(): string {
  return toIso(process.env["WAITLIST_OPENED_AT"]) ?? DEFAULT_WAITLIST_OPENED_AT;
}

export function waitlistEntryId(email: string): string {
  return createHash("sha256")
    .update(`waitlist:${normalizeEmail(email)}`)
    .digest("hex");
}

/** The id the early-access route gives a request (app/api/early-access/route.ts). */
function earlyAccessRequestId(email: string): string {
  return createHash("sha256")
    .update(`lightcast:${normalizeEmail(email)}`)
    .digest("hex");
}

function parse(
  id: string,
  data: DocumentData | undefined,
): WaitlistEntry | null {
  if (!data) {
    return null;
  }
  const parsed = waitlistEntrySchema.safeParse({ ...data, id });
  return parsed.success ? parsed.data : null;
}

function stored(entry: WaitlistEntry): DocumentData {
  const { id: _id, ...rest } = entry;
  return rest;
}

async function tell(
  hook: (entry: WaitlistEntry) => Promise<void>,
  entry: WaitlistEntry,
  moment: string,
): Promise<void> {
  try {
    await hook(entry);
  } catch (error) {
    logger.error(`[waitlist] ${moment} notice failed`, error);
  }
}

/** One entry by address, whatever its status. */
export async function readWaitlistEntry(
  email: string,
  { db = adminDb }: WaitlistStoreOptions = {},
): Promise<WaitlistEntry | null> {
  const id = waitlistEntryId(email);
  return parse(id, (await entries(db).doc(id).get()).data());
}

/** Every entry, whatever its status. */
export async function listWaitlist({
  db = adminDb,
}: WaitlistStoreOptions = {}): Promise<WaitlistEntry[]> {
  const snapshot = await entries(db).get();
  return snapshot.docs
    .map((document) => parse(document.id, document.data()))
    .filter((entry): entry is WaitlistEntry => entry !== null);
}

/** How many people are waiting (not let in, not removed). */
export async function waitingCount(
  options: WaitlistStoreOptions = {},
): Promise<number> {
  return (await listWaitlist(options)).filter(
    (entry) => statusOf(entry) === "waiting",
  ).length;
}

/** A signed-in account's verified address. */
export interface WaitlistAccount {
  readonly uid: string;
  readonly email: string;
}

/**
 * The account's entry and place, or null when it is not in the line. An
 * entry seeded before the person signed in is linked to their account here.
 */
export async function readMyWaitlistEntry(
  account: WaitlistAccount,
  options: WaitlistStoreOptions = {},
): Promise<{ entry: WaitlistEntry; place: number | null } | null> {
  const { db = adminDb, now = new Date() } = options;
  let entry = await readWaitlistEntry(account.email, { db });
  if (!entry) {
    return null;
  }
  if (entry.uid !== account.uid) {
    const updatedAt = now.toISOString();
    await entries(db).doc(entry.id).update({ uid: account.uid, updatedAt });
    entry = { ...entry, uid: account.uid, updatedAt };
  }
  if (statusOf(entry) !== "waiting") {
    return { entry, place: null };
  }
  const place = placesById(await listWaitlist({ db })).get(entry.id) ?? null;
  return { entry, place };
}

/** What the admission check needs: let in from the waitlist, or waiting and where. */
export interface WaitlistStanding {
  readonly admitted: boolean;
  readonly waiting: boolean;
  readonly place: number | null;
}

/** The standing of a verified address. Pass null for no verified address. */
export async function waitlistStanding(
  email: string | null,
  options: WaitlistStoreOptions = {},
): Promise<WaitlistStanding> {
  const none = { admitted: false, waiting: false, place: null };
  if (email === null) {
    return none;
  }
  const entry = await readWaitlistEntry(email, options);
  if (!entry) {
    return none;
  }
  const status = statusOf(entry);
  if (status === "admitted") {
    return { admitted: true, waiting: false, place: null };
  }
  if (status === "removed") {
    return none;
  }
  const place = placesById(await listWaitlist(options)).get(entry.id) ?? null;
  return { admitted: false, waiting: true, place };
}

/** The fields of an early-access request the waitlist reads. */
const earlyAccessRequestSchema = z.object({
  email: z.string(),
  createdAt: z.string().nullish(),
});

/** When this address asked for early access, if it did. */
async function earlyAccessSince(
  email: string,
  db: Firestore,
): Promise<string | null> {
  const snapshot = await db
    .collection("earlyAccessRequests")
    .doc(earlyAccessRequestId(email))
    .get();
  const parsed = earlyAccessRequestSchema.safeParse(snapshot.data());
  return parsed.success ? toIso(parsed.data.createdAt) : null;
}

/** When a Firebase account was made, or null when it can't be read. */
export async function accountCreatedAt(uid: string): Promise<string | null> {
  try {
    return toIso((await adminAuth.getUser(uid)).metadata.creationTime);
  } catch {
    return null;
  }
}

/** Whether this person was here before the waitlist opened, and since when. */
export async function recognizePrior(
  account: WaitlistAccount & { readonly createdAt: string | null },
  { db = adminDb, openedAt = waitlistOpenedAt() }: WaitlistStoreOptions = {},
): Promise<Prior | null> {
  const requested = await earlyAccessSince(account.email, db);
  const created = toIso(account.createdAt);
  return priorFrom(
    [
      created ? { kind: "account", since: created } : null,
      requested ? { kind: "early-access", since: requested } : null,
    ],
    openedAt,
  );
}

/**
 * Put the signed-in account in the line. Joining again changes nothing and
 * returns the same entry; a person who removed themselves comes back at the
 * end (or at the front, if they were here before the waitlist opened).
 * `createdAt` is when the account was made (accountCreatedAt).
 */
export async function joinWaitlist(
  account: WaitlistAccount & {
    readonly source: JoinSource;
    readonly createdAt: string | null;
  },
  options: WaitlistStoreOptions = {},
): Promise<{ entry: WaitlistEntry; joined: boolean }> {
  const { db = adminDb, now = new Date(), notices = waitlistNotices } = options;
  const email = normalizeEmail(account.email);
  const id = waitlistEntryId(email);
  const ref = entries(db).doc(id);
  const prior = await recognizePrior({ ...account, email }, options);
  const at = now.toISOString();

  const result = await db.runTransaction(async (transaction) => {
    const existing = parse(id, (await transaction.get(ref)).data());
    if (existing && statusOf(existing) !== "removed") {
      if (existing.uid === account.uid) {
        return { entry: existing, joined: false };
      }
      const linked = { ...existing, uid: account.uid, updatedAt: at };
      transaction.set(ref, stored(linked));
      return { entry: linked, joined: false };
    }
    const entry = freshEntry(id, email, account, prior, existing, at);
    transaction.set(ref, stored(entry));
    return { entry, joined: true };
  });

  if (result.joined) {
    await tell(notices.onJoined, result.entry, "joined");
  }
  return result;
}

/** A new place at the end of the line (or the front, for someone here before). */
function freshEntry(
  id: string,
  email: string,
  account: WaitlistAccount & { readonly source: JoinSource },
  prior: Prior | null,
  existing: WaitlistEntry | null,
  at: string,
): WaitlistEntry {
  return {
    id,
    email,
    uid: account.uid,
    joinedAt: at,
    source: account.source,
    prior,
    makingLink: null,
    makingSentence: null,
    startingFresh: false,
    organization: null,
    projectAt: existing?.projectAt ?? null,
    // Rejoining never earns a second "you're in" email.
    noticeAdmittedAt: existing?.noticeAdmittedAt ?? null,
    admittedAt: null,
    admittedBy: null,
    removedAt: null,
    updatedAt: at,
  };
}

/** The room codes that let people in now (PROFILES_BETA_CODES). */
export function waitlistCodes(): string[] {
  return betaCodesFrom(process.env["PROFILES_BETA_CODES"]);
}

/**
 * Let the signed-in account in with a room code, already matched against
 * waitlistCodes(). Someone waiting keeps what they told us; someone not in
 * the line (or who left it) gets an entry that is let in from the start.
 * `admittedBy` names the code, so the owner sees which room brought whom.
 * Someone already let in stays as they were. Sends nothing.
 */
export async function admitWithCode(
  account: WaitlistAccount & {
    readonly source: JoinSource;
    readonly createdAt: string | null;
  },
  code: string,
  options: WaitlistStoreOptions = {},
): Promise<WaitlistEntry> {
  const { db = adminDb, now = new Date() } = options;
  const email = normalizeEmail(account.email);
  const id = waitlistEntryId(email);
  const ref = entries(db).doc(id);
  const prior = await recognizePrior({ ...account, email }, options);
  const at = now.toISOString();

  return db.runTransaction(async (transaction) => {
    const existing = parse(id, (await transaction.get(ref)).data());
    const status = existing ? statusOf(existing) : null;
    if (existing && status === "admitted") {
      if (existing.uid === account.uid) {
        return existing;
      }
      const linked = { ...existing, uid: account.uid, updatedAt: at };
      transaction.set(ref, stored(linked));
      return linked;
    }
    const base =
      existing && status === "waiting"
        ? { ...existing, uid: account.uid }
        : freshEntry(id, email, account, prior, existing, at);
    const entry: WaitlistEntry = {
      ...base,
      admittedAt: at,
      admittedBy: codeAdmittedBy(code),
      updatedAt: at,
    };
    transaction.set(ref, stored(entry));
    return entry;
  });
}

/** Replace the answer to "What are you making?" on a waiting or admitted entry. */
export async function updateMaking(
  account: WaitlistAccount,
  making: Making,
  { db = adminDb, now = new Date() }: WaitlistStoreOptions = {},
): Promise<WaitlistEntry> {
  const id = waitlistEntryId(account.email);
  const ref = entries(db).doc(id);
  return db.runTransaction(async (transaction) => {
    const existing = parse(id, (await transaction.get(ref)).data());
    if (!existing || statusOf(existing) === "removed") {
      throw new BuildConflict("Join the waitlist first.");
    }
    const entry: WaitlistEntry = {
      ...existing,
      ...making,
      uid: account.uid,
      updatedAt: now.toISOString(),
    };
    transaction.set(ref, stored(entry));
    return entry;
  });
}

/**
 * Take the account out of the line. What they said they were making is
 * cleared; the address and times stay so the owner sees they left. Someone
 * already let in is not in the line and cannot leave it.
 * Returns false when there was no entry to remove.
 */
export async function leaveWaitlist(
  account: WaitlistAccount,
  { db = adminDb, now = new Date() }: WaitlistStoreOptions = {},
): Promise<boolean> {
  const id = waitlistEntryId(account.email);
  const ref = entries(db).doc(id);
  return db.runTransaction(async (transaction) => {
    const existing = parse(id, (await transaction.get(ref)).data());
    if (!existing || statusOf(existing) === "removed") {
      return false;
    }
    if (statusOf(existing) === "admitted") {
      throw new BuildConflict(
        "You're already in, so there is no line to leave.",
      );
    }
    const at = now.toISOString();
    transaction.set(
      ref,
      stored({
        ...existing,
        uid: account.uid,
        makingLink: null,
        makingSentence: null,
        startingFresh: false,
        organization: null,
        removedAt: at,
        updatedAt: at,
      }),
    );
    return true;
  });
}

/** One entry by its id, whatever its status. Ids are what signed leave links carry. */
export async function readWaitlistEntryById(
  id: string,
  { db = adminDb }: WaitlistStoreOptions = {},
): Promise<WaitlistEntry | null> {
  return parse(id, (await entries(db).doc(id).get()).data());
}

/** What leaving from an email link did. */
export type LeaveByLinkOutcome = "left" | "admitted" | "not-in-line";

/**
 * Leave the line from a signed email link (emailsLeave.ts), with no sign-in.
 * The same rule as leaveWaitlist: what they said they were making is cleared,
 * the address and times stay, and someone already let in is told so and
 * changes nothing. The entry keeps whatever account it was linked to.
 */
export async function leaveWaitlistById(
  id: string,
  { db = adminDb, now = new Date() }: WaitlistStoreOptions = {},
): Promise<LeaveByLinkOutcome> {
  const ref = entries(db).doc(id);
  return db.runTransaction(async (transaction) => {
    const existing = parse(id, (await transaction.get(ref)).data());
    if (!existing || statusOf(existing) === "removed") {
      return "not-in-line";
    }
    if (statusOf(existing) === "admitted") {
      return "admitted";
    }
    const at = now.toISOString();
    transaction.set(
      ref,
      stored({
        ...existing,
        makingLink: null,
        makingSentence: null,
        startingFresh: false,
        organization: null,
        removedAt: at,
        updatedAt: at,
      }),
    );
    return "left";
  });
}

/**
 * Claim the one "you're in" email for this entry: true the first time, and
 * false ever after (or when the entry is gone), so an admission undone and
 * made again never sends it twice. Claimed before sending, so a send that
 * fails is not tried again: at most once, never twice.
 */
export async function claimAdmittedNotice(
  id: string,
  { db = adminDb, now = new Date() }: WaitlistStoreOptions = {},
): Promise<boolean> {
  const ref = entries(db).doc(id);
  return db.runTransaction(async (transaction) => {
    const existing = parse(id, (await transaction.get(ref)).data());
    if (!existing || existing.noticeAdmittedAt) {
      return false;
    }
    transaction.update(ref, { noticeAdmittedAt: now.toISOString() });
    return true;
  });
}

export interface AdmissionChange {
  readonly changed: string[];
  readonly skipped: string[];
}

/**
 * Let these entries in. Only waiting entries change; missing, removed and
 * already-admitted ids are skipped. `by` is the admin's email or uid.
 */
export async function admitEntries(
  ids: readonly string[],
  by: string,
  options: WaitlistStoreOptions = {},
): Promise<AdmissionChange> {
  const { db = adminDb, now = new Date(), notices = waitlistNotices } = options;
  const at = now.toISOString();
  const admitted = await changeEach(db, ids, (entry) =>
    statusOf(entry) === "waiting"
      ? { ...entry, admittedAt: at, admittedBy: by, updatedAt: at }
      : null,
  );
  for (const entry of admitted) {
    await tell(notices.onAdmitted, entry, "admitted");
  }
  return {
    changed: admitted.map((entry) => entry.id),
    skipped: unique(ids).filter(
      (id) => !admitted.some((entry) => entry.id === id),
    ),
  };
}

/** Take admissions back: the person returns to their old place in the line. */
export async function undoAdmissions(
  ids: readonly string[],
  { db = adminDb, now = new Date() }: WaitlistStoreOptions = {},
): Promise<AdmissionChange> {
  const at = now.toISOString();
  const undone = await changeEach(db, ids, (entry) =>
    statusOf(entry) === "admitted"
      ? { ...entry, admittedAt: null, admittedBy: null, updatedAt: at }
      : null,
  );
  return {
    changed: undone.map((entry) => entry.id),
    skipped: unique(ids).filter(
      (id) => !undone.some((entry) => entry.id === id),
    ),
  };
}

function unique(ids: readonly string[]): string[] {
  return [...new Set(ids)];
}

async function changeEach(
  db: Firestore,
  ids: readonly string[],
  change: (entry: WaitlistEntry) => WaitlistEntry | null,
): Promise<WaitlistEntry[]> {
  const refs = unique(ids).map((id) => entries(db).doc(id));
  return db.runTransaction(async (transaction) => {
    const snapshots = [];
    for (const ref of refs) {
      snapshots.push(await transaction.get(ref));
    }
    const changed: WaitlistEntry[] = [];
    snapshots.forEach((snapshot, index) => {
      const ref = refs[index];
      const existing = ref ? parse(ref.id, snapshot.data()) : null;
      const next = existing ? change(existing) : null;
      if (ref && next) {
        transaction.set(ref, stored(next));
        changed.push(next);
      }
    });
    return changed;
  });
}

/**
 * Note that a person on the waitlist put a project on their waiting profile.
 * Only the first time counts, only while they are waiting, and it never lets
 * anyone in. Never throws: returns whether anything was written.
 */
export async function markWaitlistProject(
  uid: string,
  { db = adminDb, now = new Date() }: WaitlistStoreOptions = {},
): Promise<boolean> {
  try {
    const snapshot = await entries(db).where("uid", "==", uid).limit(1).get();
    const document = snapshot.docs[0];
    const entry = document ? parse(document.id, document.data()) : null;
    if (
      !document ||
      !entry ||
      statusOf(entry) !== "waiting" ||
      entry.projectAt
    ) {
      return false;
    }
    const at = now.toISOString();
    await entries(db).doc(document.id).update({ projectAt: at, updatedAt: at });
    return true;
  } catch (error) {
    logger.error("[waitlist] marking a project failed", error);
    return false;
  }
}

/**
 * Write the planned entries for people who were here before the waitlist
 * opened (rules.planPriorEntries). An address already in the line is left as
 * it is. Run by hand, once, by the owner; nothing calls it automatically.
 */
export async function seedPriorEntries(
  plans: readonly SeedPlan[],
  { db = adminDb, now = new Date() }: WaitlistStoreOptions = {},
): Promise<{ written: number; kept: number }> {
  let written = 0;
  let kept = 0;
  const at = now.toISOString();
  for (const plan of plans) {
    const id = waitlistEntryId(plan.email);
    const ref = entries(db).doc(id);
    const wrote = await db.runTransaction(async (transaction) => {
      if ((await transaction.get(ref)).exists) {
        return false;
      }
      const entry: WaitlistEntry = {
        id,
        email: normalizeEmail(plan.email),
        uid: plan.uid,
        joinedAt: at,
        source: plan.source,
        prior: plan.prior,
        makingLink: null,
        makingSentence: null,
        startingFresh: false,
        organization: null,
        projectAt: null,
        admittedAt: null,
        admittedBy: null,
        removedAt: null,
        updatedAt: at,
      };
      transaction.create(ref, stored(entry));
      return true;
    });
    if (wrote) {
      written += 1;
    } else {
      kept += 1;
    }
  }
  return { written, kept };
}

/**
 * Everyone who had an account (Firebase Auth) or an early-access request
 * (`earlyAccessRequests`), for planPriorEntries. Reads only.
 */
export async function readPriorSources({
  db = adminDb,
}: WaitlistStoreOptions = {}): Promise<{
  accounts: PriorAccount[];
  requests: PriorRequest[];
}> {
  const accounts: PriorAccount[] = [];
  let pageToken: string | undefined;
  do {
    const page = await adminAuth.listUsers(1000, pageToken);
    for (const user of page.users) {
      accounts.push({
        uid: user.uid,
        email: user.email ?? null,
        emailVerified: user.emailVerified,
        createdAt: user.metadata.creationTime ?? null,
      });
    }
    pageToken = page.pageToken;
  } while (pageToken);

  const snapshot = await db.collection("earlyAccessRequests").get();
  const requests: PriorRequest[] = [];
  for (const document of snapshot.docs) {
    const parsed = earlyAccessRequestSchema.safeParse(document.data());
    if (parsed.success) {
      requests.push({
        email: parsed.data.email,
        createdAt: parsed.data.createdAt ?? null,
      });
    }
  }
  return { accounts, requests };
}

/** Production notices: the shared mailer, the site address, signed leave links. */
const waitlistNotices: WaitlistNotices = createWaitlistNotices({
  enabled: () => waitlistEmailsOn(),
  mailer: () => configuredMailer(),
  site: () => getSiteUrl(),
  leaveUrl: (entryId) =>
    `${getSiteUrl()}${waitlistLeavePath(createWaitlistLeaveToken(entryId))}`,
  claimAdmitted: (entryId) => claimAdmittedNotice(entryId),
});
