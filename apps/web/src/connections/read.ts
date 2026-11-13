import "server-only";

import {
  CONNECTION_NAMES,
  type ConnectionView,
  type PostedBy,
  type ProjectCheck,
} from "@buffalo/schema";
import type { Firestore } from "firebase-admin/firestore";

import { ProviderError, type ProviderFetch } from "./providerHttp";
import { openCredential, recordRead, buildersWithConnections } from "./store";
import { readStripe } from "./stripe";
import { readVercel } from "./vercel";

import { projectImportEnabledFor } from "@/projectImport/http";
import { putChecks } from "@/projectImport/store";
import { adminDb } from "@/services/firebaseAdmin";

/** A connection posts as itself: the server names it, no request can. */
export function connectionPoster(view: ConnectionView): PostedBy {
  return {
    kind: "connection",
    id: view.id,
    name: CONNECTION_NAMES[view.provider],
  };
}

export type ReadOutcome =
  | { readonly ok: true; readonly count: number; readonly notes: string[] }
  | { readonly ok: false; readonly why: string };

function failure(view: ConnectionView, error: ProviderError | null): string {
  const name = CONNECTION_NAMES[view.provider];
  if (error) {
    return error.kind === "rejected"
      ? `${name} didn't accept the ${view.provider === "stripe" ? "key" : "token"}. It may have been revoked or expired; connect it again.`
      : `${name} ${error.message}. It will try again.`;
  }
  return `${name} couldn't be read. It will try again.`;
}

/**
 * Read one connection now and post what it found as Results, through the same
 * write every Result takes. Records when it read and what went wrong; the
 * message never carries the credential.
 */
export async function runConnection(
  uid: string,
  id: string,
  options: {
    db?: Firestore;
    fetchImpl?: ProviderFetch | undefined;
    now?: Date;
  } = {},
): Promise<ReadOutcome> {
  const db = options.db ?? adminDb;
  const now = options.now ?? new Date();
  const opened = await openCredential(uid, id, db);
  if (!opened) {
    return {
      ok: false,
      why: "That connection can't be read any more. Disconnect it and connect it again.",
    };
  }
  const { view, secret } = opened;
  try {
    let checks: ProjectCheck[] = [];
    let notes: string[] = [];
    if (view.mappings.length === 0) {
      notes = ["Choose which project it belongs to, then read it."];
    } else if (view.provider === "stripe") {
      for (const mapping of view.mappings.slice(0, 1)) {
        const reading = await readStripe({
          key: secret,
          repo: mapping.repo,
          now,
          fetchImpl: options.fetchImpl,
        });
        checks = reading.checks;
        notes = reading.notes;
      }
    } else {
      const reading = await readVercel({
        token: secret,
        teamId: view.teamId,
        mappings: view.mappings,
        now,
        fetchImpl: options.fetchImpl,
      });
      checks = reading.checks;
      notes = reading.notes;
    }
    if (checks.length > 0) {
      await putChecks(uid, checks, connectionPoster(view), db);
    }
    await recordRead(
      uid,
      id,
      {
        count: checks.length,
        error: notes.length > 0 ? notes.join(" ") : null,
      },
      db,
      now,
    );
    return { ok: true, count: checks.length, notes };
  } catch (error) {
    const why = failure(view, error instanceof ProviderError ? error : null);
    await recordRead(uid, id, { count: 0, error: why }, db, now);
    return { ok: false, why };
  }
}

/** The nightly read: every connection, one at a time, inside the time it is given. */
export async function runAllConnections(
  budgetMs: number,
  db: Firestore = adminDb,
): Promise<{ uid: string; id: string; outcome: string }[]> {
  const started = Date.now();
  const results: { uid: string; id: string; outcome: string }[] = [];
  for (const { uid, id } of await buildersWithConnections(db)) {
    if (Date.now() - started > budgetMs) {
      results.push({ uid, id, outcome: "skipped: out of time" });
      continue;
    }
    try {
      if (!(await projectImportEnabledFor(uid))) {
        continue;
      }
      const outcome = await runConnection(uid, id, { db });
      results.push({
        uid,
        id,
        outcome: outcome.ok ? `${outcome.count} results` : "error",
      });
    } catch (error) {
      results.push({
        uid,
        id,
        outcome: error instanceof Error ? error.name : "failed",
      });
    }
  }
  return results;
}
