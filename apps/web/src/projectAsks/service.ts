import "server-only";

import { createHash } from "node:crypto";

import type { Transaction } from "firebase-admin/firestore";

import { askRecordSchema, type AskCommand } from "./contracts";
import { askIsOpen, publicAsk, validateAskExpiry } from "./core";
import { askSourceFingerprint } from "./sourceEvidence";

import { publicProfilesOpen } from "@/domain/publicProfiles";
import { BuildForbidden, BuildInvalid } from "@/lib/operationErrors";
import {
  currentPublicProject,
  currentPublicProjects,
  requireProjectAccess,
} from "@/projects/authority";
import { createPublishedStore } from "@/projects/ownedRecords";
import { adminDb } from "@/services/firebaseAdmin";

export const askStore = createPublishedStore(
  "projectAskPublications",
  askRecordSchema,
);
export async function readAskLinkSource(id: string, transaction: Transaction) {
  const document = await transaction.get(
    adminDb.collection("projectAskPublications").doc(id),
  );
  const parsed = askRecordSchema.safeParse(document.data());
  return parsed.success ? { ownerId: parsed.data.ownerId } : null;
}

export async function listOwnedAsks(actorId: string) {
  return askStore.listOwner(actorId);
}

export function projectAskId(ownerId: string, projectId: string): string {
  return createHash("sha256")
    .update(JSON.stringify([ownerId, projectId]))
    .digest("hex");
}

export async function executeAsk(actorId: string, command: AskCommand) {
  const now = new Date();
  const id =
    command.action === "save"
      ? projectAskId(command.project.ownerId, command.project.projectId)
      : command.id;
  return askStore.mutate(
    id,
    actorId,
    command.expectedRevision,
    async (current, transaction) => {
      const meta = {
        id,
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
        command.action === "save" ? command.project : current?.project;
      if (!reference) {
        throw new BuildForbidden();
      }
      const project = await requireProjectAccess(
        transaction,
        reference,
        actorId,
      );
      const text = project.currentAsk?.trim();
      if (!text) {
        throw new BuildInvalid("Add the current ask to your Project first");
      }
      const expiresOn =
        command.action === "save" ? command.expiresOn : current?.expiresOn;
      if (!expiresOn) {
        throw new BuildForbidden();
      }
      try {
        validateAskExpiry(expiresOn, now);
      } catch (error) {
        throw new BuildInvalid(
          error instanceof Error ? error.message : "Invalid expiry",
        );
      }
      if (command.action === "publish") {
        if (
          !current ||
          current.sourceFingerprint !== askSourceFingerprint(project)
        ) {
          throw new BuildInvalid(
            "The Project changed. Save and review the ask again before publishing",
          );
        }
        if (project.privacy !== "public") {
          throw new BuildInvalid(
            "The source Project must be public before this ask is published",
          );
        }
        if (current.lifecycle !== "open") {
          throw new BuildInvalid("Save a new draft to reopen a resolved ask");
        }
      }
      return {
        ...meta,
        project: reference,
        title: project.title,
        text,
        kind:
          command.action === "save"
            ? command.kind
            : (current?.kind ?? ("need" as const)),
        expiresOn,
        publication:
          command.action === "publish"
            ? ("published" as const)
            : ("draft" as const),
        lifecycle: "open" as const,
        resolution: null,
        sourceFingerprint: askSourceFingerprint(project),
        approvedAt: command.action === "publish" ? now.toISOString() : null,
      };
    },
  );
}

/** A query scans up to this many pages for matches before returning. */
const MAX_SEARCH_PAGES = 5;
const SEARCH_PAGE_TARGET = 50;

export async function listPublicAsks(cursor: string | null, query = "") {
  if (!publicProfilesOpen()) {
    return { asks: [], nextCursor: null };
  }
  const now = new Date();
  const words = query.trim().toLowerCase().split(/\s+/u).filter(Boolean);
  const candidates: Awaited<
    ReturnType<typeof askStore.listPublished>
  >["records"] = [];
  let nextCursor = cursor;
  let pages = 0;
  // Without a query this reads one page, as before. With a query it keeps
  // scanning so matches beyond the first page are found, bounded per request.
  do {
    const page = await askStore.listPublished(nextCursor);
    pages += 1;
    nextCursor = page.nextCursor;
    candidates.push(
      ...page.records.filter(
        (ask) =>
          askIsOpen(ask, now) &&
          words.every((word) =>
            `${ask.title} ${ask.text}`.toLowerCase().includes(word),
          ),
      ),
    );
  } while (
    words.length > 0 &&
    nextCursor !== null &&
    candidates.length < SEARCH_PAGE_TARGET &&
    pages < MAX_SEARCH_PAGES
  );
  const visible = await currentPublicProjects(
    candidates.map((ask) => ({
      reference: ask.project,
      fingerprint: ask.sourceFingerprint,
    })),
    undefined,
    askSourceFingerprint,
  );
  return {
    asks: candidates
      .filter((_, index) => visible[index] === true)
      .map((ask) => publicAsk(ask, now))
      .filter((ask) => ask !== null),
    nextCursor,
  };
}

export async function getPublicAsk(id: string) {
  if (!publicProfilesOpen()) {
    return null;
  }
  const ask = await askStore.get(id);
  if (
    !ask ||
    !(await currentPublicProject(
      ask.project,
      ask.sourceFingerprint,
      undefined,
      askSourceFingerprint,
    ))
  ) {
    return null;
  }
  return publicAsk(ask, new Date());
}
