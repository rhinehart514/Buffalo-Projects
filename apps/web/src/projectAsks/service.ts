import "server-only";

import { randomUUID } from "node:crypto";

import type { ProjectReference } from "@buffalo/schema";
import type { Firestore, Transaction } from "firebase-admin/firestore";

import {
  askRecordSchema,
  MAX_OPEN_ASKS,
  type AskCommand,
  type ProjectAsk,
} from "./contracts";
import {
  askFingerprint,
  askIsApproved,
  askIsOpen,
  publicAsk,
  validateAskExpiry,
  type AskStatusFilter,
  type PublicAsk,
} from "./core";
import { askIsLive } from "./lifecycle";

import { publicProfilesOpen } from "@/domain/publicProfiles";
import {
  BuildConflict,
  BuildForbidden,
  BuildInvalid,
} from "@/lib/operationErrors";
import {
  currentPublicProject,
  currentPublicProjects,
  requireProjectAccess,
} from "@/projects/authority";
import { createPublishedStore } from "@/projects/ownedRecords";
import { adminDb } from "@/services/firebaseAdmin";
import { addDays, calendarDay } from "@/time/buffaloDate";

export const askStore = createPublishedStore(
  "projectAskPublications",
  askRecordSchema,
);
const records = () => adminDb.collection("projectAskPublications");

function projectAsksQuery(reference: ProjectReference) {
  return records()
    .where("ownerId", "==", reference.ownerId)
    .where("project.projectId", "==", reference.projectId)
    .limit(50);
}

/** An ask to link to must be this owner's, on the same Project, and published. */
export async function readAskLinkSource(id: string, transaction: Transaction) {
  const document = await transaction.get(records().doc(id));
  const parsed = askRecordSchema.safeParse(document.data());
  return parsed.success
    ? {
        ownerId: parsed.data.ownerId,
        project: parsed.data.project,
        published: askIsApproved(parsed.data),
      }
    : null;
}

/**
 * An ask a reader may act on: approved by its owner, still the words they
 * approved, and not resolved or past its day. Null otherwise.
 */
export async function readOpenAsk(
  id: string,
  transaction: Transaction,
  now: Date,
  database: Firestore = adminDb,
): Promise<ProjectAsk | null> {
  const document = await transaction.get(
    database.collection("projectAskPublications").doc(id),
  );
  const parsed = askRecordSchema.safeParse(document.data());
  return parsed.success &&
    parsed.data.id === document.id &&
    askIsOpen(parsed.data, now)
    ? parsed.data
    : null;
}

export async function listOwnedAsks(actorId: string) {
  return askStore.listOwner(actorId);
}

/** Every ask on one Project, whatever its state. Only its owner reads this. */
export async function listProjectAsks(
  actorId: string,
  reference: ProjectReference,
): Promise<ProjectAsk[]> {
  if (reference.ownerId !== actorId) {
    throw new BuildForbidden();
  }
  const snapshot = await projectAsksQuery(reference).get();
  return snapshot.docs.flatMap((document) => {
    const parsed = askRecordSchema.safeParse(document.data());
    return parsed.success && parsed.data.id === document.id
      ? [parsed.data]
      : [];
  });
}

async function liveAsksOnProject(
  transaction: Transaction,
  reference: ProjectReference,
  now: Date,
): Promise<ProjectAsk[]> {
  const snapshot = await transaction.get(projectAsksQuery(reference));
  return snapshot.docs.flatMap((document) => {
    const parsed = askRecordSchema.safeParse(document.data());
    return parsed.success && askIsLive(parsed.data, now) ? [parsed.data] : [];
  });
}

export async function executeAsk(actorId: string, command: AskCommand) {
  const now = new Date();
  return askStore.mutate(
    command.id,
    actorId,
    command.expectedRevision,
    async (current, transaction) => {
      const meta = {
        id: command.id,
        ownerId: actorId,
        revision: command.expectedRevision + 1,
        createdAt: current?.createdAt ?? now.toISOString(),
        updatedAt: now.toISOString(),
      };
      if (command.action === "withdraw") {
        if (!current) {
          throw new BuildForbidden();
        }
        return { ...current, ...meta, publication: "withdrawn" as const };
      }
      if (command.action === "resolve") {
        if (!current) {
          throw new BuildForbidden();
        }
        return {
          ...current,
          ...meta,
          lifecycle: "resolved" as const,
          resolution: command.resolution || null,
        };
      }
      const reference =
        command.action === "save"
          ? { ownerId: actorId, projectId: command.projectId }
          : current?.project;
      if (!reference) {
        throw new BuildForbidden();
      }
      if (
        current &&
        (reference.ownerId !== current.project.ownerId ||
          reference.projectId !== current.project.projectId)
      ) {
        throw new BuildInvalid("An ask cannot be moved to a different Project");
      }
      const project = await requireProjectAccess(
        transaction,
        reference,
        actorId,
      );
      if (current?.lifecycle === "resolved") {
        throw new BuildInvalid(
          "A resolved ask stays as it is. Make a new ask instead",
        );
      }
      const content =
        command.action === "save"
          ? {
              kind: command.kind,
              title: command.title,
              text: command.text,
              reach: command.reach,
              expiresOn: command.expiresOn,
            }
          : current;
      if (!content) {
        throw new BuildForbidden();
      }
      // Saving the words already approved changes nothing, so it must not
      // take an approved ask back to a draft.
      const unchanged =
        command.action === "save" &&
        current !== null &&
        askIsApproved(current) &&
        askFingerprint(content) === current.sourceFingerprint;
      try {
        validateAskExpiry(content.expiresOn, now);
      } catch (error) {
        throw new BuildInvalid(
          error instanceof Error ? error.message : "Invalid expiry",
        );
      }
      if (command.action === "save") {
        const others = (
          await liveAsksOnProject(transaction, reference, now)
        ).filter((ask) => ask.id !== command.id);
        if (others.length >= MAX_OPEN_ASKS) {
          throw new BuildInvalid(
            `A Project can have ${MAX_OPEN_ASKS} asks at once, drafts included. Resolve or withdraw one first`,
          );
        }
      } else {
        if (
          !current ||
          current.publication === "withdrawn" ||
          current.sourceFingerprint !== askFingerprint(current)
        ) {
          throw new BuildInvalid("Save the ask again before publishing it");
        }
        if (!project.pageIsPublic) {
          throw new BuildInvalid(
            "The Project must be public, and on your page, before an ask on it is published",
          );
        }
      }
      return {
        ...meta,
        project: reference,
        kind: content.kind,
        title: content.title,
        text: content.text,
        reach: content.reach,
        expiresOn: content.expiresOn,
        publication:
          command.action === "publish" || unchanged
            ? ("published" as const)
            : ("draft" as const),
        lifecycle: "open" as const,
        resolution: null,
        sourceFingerprint: askFingerprint(content),
        approvedAt:
          command.action === "publish"
            ? now.toISOString()
            : unchanged
              ? current.approvedAt
              : null,
        source:
          command.action === "save"
            ? (command.source ?? current?.source ?? null)
            : (current?.source ?? null),
      };
    },
  );
}

/** A query scans up to this many pages for matches before returning. */
const MAX_SEARCH_PAGES = 5;
const SEARCH_PAGE_TARGET = 50;

/**
 * Approved asks on public Projects. By default only the ones still open; with
 * "all", expired and resolved ones too, each carrying its status, so a reader
 * who saw an ask can learn how it ended.
 */
export async function listPublicAsks(
  cursor: string | null,
  query = "",
  status: AskStatusFilter = "open",
) {
  if (!publicProfilesOpen()) {
    return { asks: [], nextCursor: null };
  }
  const now = new Date();
  const words = query.trim().toLowerCase().split(/\s+/u).filter(Boolean);
  const candidates: PublicAsk[] = [];
  const sources: ProjectAsk[] = [];
  let nextCursor = cursor;
  let pages = 0;
  // Without a query this reads one page, as before. With a query it keeps
  // scanning so matches beyond the first page are found, bounded per request.
  do {
    const page = await askStore.listPublished(nextCursor);
    pages += 1;
    nextCursor = page.nextCursor;
    for (const ask of page.records) {
      const shown = publicAsk(ask, now);
      if (
        shown &&
        (status === "all" || shown.status === "open") &&
        words.every((word) =>
          `${ask.title} ${ask.text} ${ask.reach ?? ""}`
            .toLowerCase()
            .includes(word),
        )
      ) {
        candidates.push(shown);
        sources.push(ask);
      }
    }
  } while (
    words.length > 0 &&
    nextCursor !== null &&
    candidates.length < SEARCH_PAGE_TARGET &&
    pages < MAX_SEARCH_PAGES
  );
  const visible = await currentPublicProjects(
    sources.map((ask) => ask.project),
  );
  return {
    asks: candidates.filter((_, index) => visible[index] !== null),
    nextCursor,
  };
}

export async function getPublicAsk(id: string): Promise<PublicAsk | null> {
  if (!publicProfilesOpen()) {
    return null;
  }
  const ask = await askStore.get(id);
  if (!ask || !(await currentPublicProject(ask.project))) {
    return null;
  }
  return publicAsk(ask, new Date());
}

/**
 * A public ask with the Project it belongs to, so its own address can show
 * it on that Project's page.
 */
export async function getPublicAskPlace(
  id: string,
): Promise<{ ask: PublicAsk; project: ProjectReference } | null> {
  if (!publicProfilesOpen()) {
    return null;
  }
  const stored = await askStore.get(id);
  if (!stored || !(await currentPublicProject(stored.project))) {
    return null;
  }
  const ask = publicAsk(stored, new Date());
  return ask ? { ask, project: stored.project } : null;
}

/** The approved asks on one public Project, open or ended, for its page. */
export async function listPublicProjectAsks(
  reference: ProjectReference,
): Promise<PublicAsk[]> {
  if (!(await currentPublicProject(reference))) {
    return [];
  }
  const now = new Date();
  const snapshot = await projectAsksQuery(reference).get();
  return snapshot.docs
    .flatMap((document) => {
      const parsed = askRecordSchema.safeParse(document.data());
      return parsed.success && parsed.data.id === document.id
        ? [parsed.data]
        : [];
    })
    .map((ask) => publicAsk(ask, now))
    .filter((ask) => ask !== null);
}

/**
 * Approved asks on a builder's public Projects, by Project id. The caller
 * names the Projects it is already showing as public; nothing else is read
 * into the result.
 */
export async function listPublicAsksByProject(
  ownerId: string,
  projectIds: readonly string[],
): Promise<Record<string, PublicAsk[]>> {
  if (!publicProfilesOpen() || projectIds.length === 0) {
    return {};
  }
  const now = new Date();
  const shown = new Set(projectIds);
  const byProject: Record<string, PublicAsk[]> = {};
  for (const ask of await askStore.listOwner(ownerId)) {
    const asked = publicAsk(ask, now);
    if (asked && shown.has(ask.project.projectId)) {
      (byProject[ask.project.projectId] ??= []).push(asked);
    }
  }
  return byProject;
}

/**
 * An ask shows only while its Project's page is public. When the Project stops
 * being, its published asks are withdrawn, with no resolution recorded, so
 * making the Project public again brings back nothing the owner has not
 * approved afresh. Resolved asks stay as they ended.
 */
export async function withdrawPublishedAsks(
  reference: ProjectReference,
): Promise<number> {
  const snapshot = await projectAsksQuery(reference).get();
  let withdrawn = 0;
  for (const document of snapshot.docs) {
    const parsed = askRecordSchema.safeParse(document.data());
    if (
      !parsed.success ||
      parsed.data.id !== document.id ||
      parsed.data.publication !== "published" ||
      parsed.data.lifecycle !== "open"
    ) {
      continue;
    }
    const ask = parsed.data;
    try {
      await askStore.mutate(ask.id, ask.ownerId, ask.revision, (current) => {
        if (!current) {
          throw new BuildForbidden();
        }
        return {
          ...current,
          revision: current.revision + 1,
          updatedAt: new Date().toISOString(),
          publication: "withdrawn" as const,
        };
      });
      withdrawn += 1;
    } catch (error) {
      // Someone changed it a moment ago; the next change re-checks it.
      if (!(error instanceof BuildConflict)) {
        throw error;
      }
    }
  }
  return withdrawn;
}

/** How long a draft from a file stays open unless its owner picks a day. */
const DRAFT_FROM_FILE_DAYS = 30;

/** What a heading in a project.md is called, however its words are edited later. */
function fileSource(ask: Pick<ProjectAsk, "kind" | "title">): string {
  return `file:${ask.kind}:${ask.title.trim().toLowerCase()}`;
}

/**
 * Asks a project.md names become private drafts, never published. An ask the
 * Project already has is matched by its heading (kind and title), not its
 * words, and left exactly as it is, whatever its state: pushing the file again
 * adds nothing, never overwrites a draft the owner edited on the site, never
 * changes approved words, and never brings a withdrawn or resolved ask back.
 * An ask made on the site, with no heading, is matched by identical words.
 */
export async function draftAsksFromFile(
  actorId: string,
  ownerId: string,
  projectId: string,
  asks: readonly Pick<ProjectAsk, "kind" | "title" | "text" | "reach">[],
): Promise<{ drafted: number; skipped: string[] }> {
  // Asks are the owner's alone to draft; a co-owner's file leaves them be.
  if (actorId !== ownerId) {
    return { drafted: 0, skipped: ["Only the Project's owner can add asks"] };
  }
  const reference = { ownerId, projectId };
  const existing = await listProjectAsks(actorId, reference);
  const skipped: string[] = [];
  let drafted = 0;
  for (const ask of asks) {
    const source = fileSource(ask);
    if (
      existing.some(
        (known) =>
          known.source === source ||
          (known.kind === ask.kind &&
            known.title === ask.title &&
            known.text === ask.text &&
            known.reach === ask.reach),
      )
    ) {
      continue;
    }
    try {
      await executeAsk(actorId, {
        action: "save",
        id: randomUUID(),
        expectedRevision: 0,
        projectId: reference.projectId,
        ...ask,
        expiresOn: addDays(calendarDay(new Date()), DRAFT_FROM_FILE_DAYS),
        source,
      });
      drafted += 1;
    } catch (error) {
      if (!(error instanceof BuildInvalid)) {
        throw error;
      }
      skipped.push(`${ask.title}: ${error.message}`);
    }
  }
  return { drafted, skipped };
}
