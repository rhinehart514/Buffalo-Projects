import "server-only";

import { randomBytes } from "node:crypto";

import {
  type CheckMeasure,
  type PostedBy,
  type ProjectCheck,
  type StoredCheck,
  storedCheckSchema,
} from "@buffalo/schema";
import {
  type DocumentData,
  FieldValue,
  type Firestore,
} from "firebase-admin/firestore";
import { z } from "zod";

import type { ImportedProject } from "./github";
import {
  checkId,
  choiceFor,
  findProject,
  importStateSchema,
  LINKED_OWNER,
  projectSiteSchema,
  type ImportState,
  type ProjectChoice,
  type ProjectSite,
} from "./model";
import { publicFetch } from "./picture";

import { adminDb } from "@/services/firebaseAdmin";

// builders/{uid}/projectImport/state   the latest import plus the owner's choices
// builders/{uid}/projectChecks/{id}    one cell of the grid, written by the owner's agent

const stateDoc = (uid: string, db: Firestore) =>
  db.collection("builders").doc(uid).collection("projectImport").doc("state");
const checks = (uid: string, db: Firestore) =>
  db.collection("builders").doc(uid).collection("projectChecks");

export async function readImportState(
  uid: string,
  db: Firestore = adminDb,
): Promise<ImportState | null> {
  const snapshot = await stateDoc(uid, db).get();
  if (!snapshot.exists) {
    return null;
  }
  return importStateSchema.parse(snapshot.data());
}

export async function saveImport(
  uid: string,
  input: {
    login: string;
    source: ImportState["source"];
    projects: ImportedProject[];
  },
  db: Firestore = adminDb,
): Promise<void> {
  // Choices survive a re-import; only the read data is replaced.
  await stateDoc(uid, db).set(
    {
      login: input.login,
      source: input.source,
      projects: input.projects,
      importedAt: new Date().toISOString(),
    },
    { merge: true },
  );
}

const storedSitesSchema = z.object({
  choices: z.record(z.string(), z.object({ site: z.unknown() })).optional(),
});

/** The address stored for one entry, when there is one that still reads. */
function storedSite(
  data: DocumentData | undefined,
  id: string,
): ProjectSite | undefined {
  const stored = storedSitesSchema.safeParse(data);
  const site = projectSiteSchema.safeParse(
    stored.success ? stored.data.choices?.[id]?.site : undefined,
  );
  return site.success ? site.data : undefined;
}

/**
 * The owner's choice for one entry. Its `site` belongs to the server: a choice
 * from a request never sets or clears it, so whatever is stored stays.
 */
export async function setChoice(
  uid: string,
  repo: string,
  choice: ProjectChoice,
  db: Firestore = adminDb,
): Promise<void> {
  const { site: _site, ...owned } = choice;
  const ref = stateDoc(uid, db);
  await db.runTransaction(async (transaction) => {
    const kept = storedSite((await transaction.get(ref)).data(), repo);
    transaction.set(
      ref,
      { choices: { [repo]: kept ? { ...owned, site: kept } : owned } },
      { merge: true },
    );
  });
}

/** What a page said about itself, offered to an entry that says nothing yet. */
export interface PageWords {
  readonly description: string | null;
  readonly pictureUrl: string | null;
  readonly iconUrl: string | null;
}

/**
 * Give one of the owner's entries its address and what it answered. A thing
 * added by address or by name that has no line, picture or mark yet takes the
 * page's own; nothing the owner wrote is replaced. False when the entry isn't
 * theirs.
 */
export async function setProjectSite(
  uid: string,
  id: string,
  site: ProjectSite,
  page: PageWords | null = null,
  db: Firestore = adminDb,
): Promise<boolean> {
  const ref = stateDoc(uid, db);
  return db.runTransaction(async (transaction) => {
    const parsed = importStateSchema.safeParse(
      (await transaction.get(ref)).data(),
    );
    const entry = parsed.success ? findProject(parsed.data, id) : undefined;
    if (!parsed.success || !entry) {
      return false;
    }
    const state = parsed.data;
    const linked =
      page && entry.owner === LINKED_OWNER
        ? state.linked.map((item) =>
            item.fullName === id
              ? {
                  ...item,
                  description: item.description ?? page.description,
                  pictureUrl: item.pictureUrl ?? page.pictureUrl,
                  iconUrl: item.iconUrl ?? page.iconUrl,
                }
              : item,
          )
        : null;
    transaction.set(
      ref,
      {
        choices: {
          ...state.choices,
          [id]: { ...choiceFor(state, entry), site },
        },
        ...(linked ? { linked } : null),
      },
      { merge: true },
    );
    return true;
  });
}

const tiesSchema = z.object({
  workProjectIds: z.record(z.string(), z.string()).optional(),
});

/**
 * Tie a Grid entry to the Work Project it is, and say which Work Project it is
 * tied to. Only the server writes this, and only when the entry has no tie, so
 * two requests that both made a Work Project settle on the first one's. An
 * entry tied to a record that has since gone passes that id as `replacing`.
 */
export async function tieWorkProject(
  uid: string,
  gridId: string,
  workProjectId: string,
  db: Firestore = adminDb,
  replacing?: string,
): Promise<string> {
  const ref = stateDoc(uid, db);
  return db.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(ref);
    const stored = tiesSchema.safeParse(snapshot.data());
    const tied = stored.success
      ? stored.data.workProjectIds?.[gridId]
      : undefined;
    if (tied && tied !== replacing) {
      return tied;
    }
    transaction.set(
      ref,
      { workProjectIds: { [gridId]: workProjectId } },
      { merge: true },
    );
    return workProjectId;
  });
}

export async function listChecks(
  uid: string,
  db: Firestore = adminDb,
): Promise<StoredCheck[]> {
  const snapshot = await checks(uid, db).get();
  return snapshot.docs.flatMap((doc) => {
    const parsed = storedCheckSchema.safeParse(doc.data());
    return parsed.success ? [parsed.data] : [];
  });
}

/** A run as written: optional fields cleared when absent, history appended. */
interface CheckWrite extends Omit<
  ProjectCheck,
  "label" | "value" | "measure" | "nextStep"
> {
  label: string | FieldValue;
  value: number | FieldValue;
  measure: CheckMeasure | FieldValue;
  nextStep: string | FieldValue;
  history?: FieldValue;
  postedBy: PostedBy;
}

/**
 * One run as a merge write: the latest run replaces the cell, fields the new
 * run leaves out are cleared, and a measured run is added to the history in
 * the same write, so no read is needed first.
 */
function checkWrite(check: ProjectCheck, postedBy: PostedBy): CheckWrite {
  const cleared = FieldValue.delete();
  const { label, value, measure, nextStep, ...rest } = check;
  const write: CheckWrite = {
    ...rest,
    label: label ?? cleared,
    value: value ?? cleared,
    measure: measure ?? cleared,
    nextStep: nextStep ?? cleared,
    postedBy,
  };
  if (measure) {
    write.history = FieldValue.arrayUnion({
      value: measure.value,
      runAt: check.runAt,
    });
  }
  return write;
}

export async function putChecks(
  uid: string,
  input: ProjectCheck[],
  postedBy: PostedBy,
  db: Firestore = adminDb,
): Promise<void> {
  const batch = db.batch();
  for (const check of input) {
    batch.set(
      checks(uid, db).doc(checkId(check.repo, check.analysis)),
      checkWrite(check, postedBy),
      { merge: true },
    );
  }
  await batch.commit();
}

/** At most this many addresses are read per builder per night. */
export const SITES_PER_BUILDER = 20;
const SITE_READS_AT_ONCE = 4;
const SITE_TIMEOUT_MS = 4_000;

/**
 * Read every address a builder has on their table again and keep what each
 * answered, so "answered today" stays true. An address that doesn't answer is
 * kept with no status; nothing is ever removed. A thing added by its address
 * gets its address as a `site`, so every check's time lives in one place.
 */
export async function recheckSites(
  uid: string,
  options: { db?: Firestore; fetchImpl?: typeof fetch; now?: Date } = {},
): Promise<{ checked: number }> {
  const db = options.db ?? adminDb;
  const fetcher = options.fetchImpl ?? fetch;
  const ref = stateDoc(uid, db);
  const parsed = importStateSchema.safeParse((await ref.get()).data());
  if (!parsed.success) {
    return { checked: 0 };
  }
  const state = parsed.data;
  const targets = [...state.projects, ...state.linked]
    .flatMap((project) => {
      const url =
        state.choices[project.fullName]?.site?.url ??
        (project.owner === LINKED_OWNER ? project.liveUrl : null);
      return url ? [{ id: project.fullName, url }] : [];
    })
    .slice(0, SITES_PER_BUILDER);
  // A short wait per hop: a night has many builders to get through.
  const quick: typeof fetch = (input, init) =>
    fetcher(input, {
      ...init,
      signal: AbortSignal.timeout(SITE_TIMEOUT_MS),
    });
  const answers: { id: string; url: string; status: number | null }[] = [];
  for (let at = 0; at < targets.length; at += SITE_READS_AT_ONCE) {
    const batch = targets.slice(at, at + SITE_READS_AT_ONCE);
    answers.push(
      ...(await Promise.all(
        batch.map(async (target) => ({
          ...target,
          status: (await publicFetch(target.url, quick))?.status ?? null,
        })),
      )),
    );
  }
  if (answers.length === 0) {
    return { checked: 0 };
  }
  const checkedAt = (options.now ?? new Date()).toISOString();
  await db.runTransaction(async (transaction) => {
    const fresh = importStateSchema.safeParse(
      (await transaction.get(ref)).data(),
    );
    if (!fresh.success) {
      return;
    }
    const choices = { ...fresh.data.choices };
    for (const answer of answers) {
      const entry = findProject(fresh.data, answer.id);
      const choice = entry ? choiceFor(fresh.data, entry) : undefined;
      // The owner gave another address while this one was being read.
      const current =
        choice?.site?.url ??
        (entry?.owner === LINKED_OWNER ? entry.liveUrl : null);
      if (!entry || !choice || current !== answer.url) {
        continue;
      }
      choices[answer.id] = {
        ...choice,
        site: { url: answer.url, status: answer.status, checkedAt },
      };
    }
    transaction.set(ref, { choices }, { merge: true });
  });
  return { checked: answers.length };
}

const shares = (db: Firestore) => db.collection("projectImportShares");
const shareOwnerSchema = z.object({ uid: z.string().min(1) });
const shareTokenSchema = z.object({ shareToken: z.string().nullish() });
export async function createShare(
  uid: string,
  db: Firestore = adminDb,
): Promise<string> {
  const token = randomBytes(12).toString("base64url");
  await db.runTransaction(async (transaction) => {
    const stateRef = stateDoc(uid, db);
    const state = await transaction.get(stateRef);
    const previous = shareTokenSchema.parse(state.data() ?? {}).shareToken;
    if (previous) {
      transaction.delete(shares(db).doc(previous));
    }
    transaction.set(shares(db).doc(token), {
      uid,
      createdAt: new Date().toISOString(),
    });
    transaction.set(stateRef, { shareToken: token }, { merge: true });
  });
  return token;
}

export async function revokeShare(
  uid: string,
  db: Firestore = adminDb,
): Promise<void> {
  await db.runTransaction(async (transaction) => {
    const stateRef = stateDoc(uid, db);
    const state = await transaction.get(stateRef);
    const previous = shareTokenSchema.parse(state.data() ?? {}).shareToken;
    if (previous) {
      transaction.delete(shares(db).doc(previous));
    }
    transaction.set(stateRef, { shareToken: null }, { merge: true });
  });
}

export async function ownerForShare(
  token: string,
  db: Firestore = adminDb,
): Promise<string | null> {
  if (!/^[\w-]{10,40}$/.test(token)) {
    return null;
  }
  const snapshot = await shares(db).doc(token).get();
  const parsed = shareOwnerSchema.safeParse(snapshot.data());
  if (!parsed.success) {
    return null;
  }
  const state = await stateDoc(parsed.data.uid, db).get();
  return shareTokenSchema.parse(state.data() ?? {}).shareToken === token
    ? parsed.data.uid
    : null;
}
