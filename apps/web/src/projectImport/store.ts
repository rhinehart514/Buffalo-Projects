import "server-only";

import { type ProjectCheck, projectCheckSchema } from "@buffalo/schema";
import type { Firestore } from "firebase-admin/firestore";
import { z } from "zod";

import type { ImportedProject } from "./github";
import { importGitHubProjects } from "./github";
import { checkId, type ImportState, type ProjectChoice } from "./model";

import { decryptToken, encryptToken } from "@/lib/tokenEncryption";
import { adminDb } from "@/services/firebaseAdmin";

const sealedTokenSchema = z.object({ githubImportToken: z.string().min(1) });
const githubLoginSchema = z.object({ login: z.string().min(1) });

// builders/{uid}/projectImport/state   the latest import plus the owner's choices
// builders/{uid}/projectChecks/{id}    one cell of the grid, written by the owner's agent
// builders/{uid}.githubImportToken     encrypted like linearAccessToken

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
  // SAFETY: only saveImport, setChoice and the share calls write this
  // document, all from typed values. `choices` is absent until the owner
  // makes a first choice, so it is defaulted here, once, for every reader.
  const stored = snapshot.data() as Omit<ImportState, "choices"> &
    Partial<Pick<ImportState, "choices">>;
  return { ...stored, choices: stored.choices ?? {} };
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

export async function setChoice(
  uid: string,
  repo: string,
  choice: ProjectChoice,
  db: Firestore = adminDb,
): Promise<void> {
  await stateDoc(uid, db).set({ choices: { [repo]: choice } }, { merge: true });
}

export async function listChecks(
  uid: string,
  db: Firestore = adminDb,
): Promise<ProjectCheck[]> {
  const snapshot = await checks(uid, db).get();
  return snapshot.docs.flatMap((doc) => {
    const parsed = projectCheckSchema.safeParse(doc.data());
    return parsed.success ? [parsed.data] : [];
  });
}

export async function putChecks(
  uid: string,
  input: ProjectCheck[],
  db: Firestore = adminDb,
): Promise<void> {
  const batch = db.batch();
  for (const check of input) {
    batch.set(checks(uid, db).doc(checkId(check.repo, check.analysis)), check);
  }
  await batch.commit();
}

export async function storeGitHubImportToken(
  uid: string,
  token: string,
  scope: string,
  db: Firestore = adminDb,
) {
  await db
    .collection("builders")
    .doc(uid)
    .set(
      {
        githubImportToken: encryptToken(token),
        githubImportScope: scope,
        githubImportConnectedAt: new Date().toISOString(),
      },
      { merge: true },
    );
}

export async function clearGitHubImportToken(
  uid: string,
  db: Firestore = adminDb,
) {
  await db.collection("builders").doc(uid).set(
    {
      githubImportToken: null,
      githubImportScope: null,
      githubImportConnectedAt: null,
    },
    { merge: true },
  );
}

export async function readGitHubImportToken(
  uid: string,
  db: Firestore = adminDb,
): Promise<string | null> {
  const snapshot = await db.collection("builders").doc(uid).get();
  const parsed = sealedTokenSchema.safeParse(snapshot.data());
  if (!parsed.success) {
    return null;
  }
  try {
    return decryptToken(parsed.data.githubImportToken);
  } catch {
    return null;
  }
}

/** Read GitHub with the stored token and save what it found. */
export async function runImport(
  uid: string,
  options: { db?: Firestore; fetchImpl?: typeof fetch } = {},
): Promise<{ count: number } | { error: "not_connected" | "github_rejected" }> {
  const db = options.db ?? adminDb;
  const token = await readGitHubImportToken(uid, db);
  if (!token) {
    return { error: "not_connected" };
  }
  const fetcher = options.fetchImpl ?? fetch;
  const user = await fetcher("https://api.github.com/user", {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
    },
    signal: AbortSignal.timeout(10_000),
  });
  if (!user.ok) {
    return { error: "github_rejected" };
  }
  const profile = githubLoginSchema.safeParse(await user.json());
  if (!profile.success) {
    return { error: "github_rejected" };
  }
  const login = profile.data.login;
  const projects = await importGitHubProjects({
    token,
    sinceDays: 90,
    fetchImpl: options.fetchImpl,
  });
  await saveImport(uid, { login, source: "oauth", projects }, db);
  return { count: projects.length };
}

/** Everyone with a stored import token, for the nightly re-check. */
export async function buildersWithImportToken(
  db: Firestore = adminDb,
): Promise<string[]> {
  const snapshot = await db
    .collection("builders")
    .where("githubImportConnectedAt", ">", "")
    .limit(200)
    .get();
  return snapshot.docs.map((doc) => doc.id);
}
