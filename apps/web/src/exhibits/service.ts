import "server-only";

import { createHash } from "node:crypto";

import type { Transaction } from "firebase-admin/firestore";
import type { z } from "zod";

import { exhibitRecordSchema, type ExhibitCommand } from "./contracts";
import { exhibitFingerprint, publicExhibit } from "./core";

import { publicProfilesOpen } from "@/domain/publicProfiles";
import { BuildForbidden, BuildInvalid } from "@/lib/operationErrors";
import { getPublicAsk, readAskLinkSource } from "@/projectAsks/service";
import {
  currentPublicProject,
  requireProjectAccess,
} from "@/projects/authority";
import { createPublishedStore } from "@/projects/ownedRecords";
import { readWorkEntryEvidence } from "@/projects/workEntries";

const store = createPublishedStore("projectExhibits", exhibitRecordSchema);
function evidenceFingerprint(evidence: {
  title: string;
  evidenceLinks?: string[] | null;
}) {
  return createHash("sha256")
    .update(
      JSON.stringify({
        title: evidence.title,
        links: evidence.evidenceLinks ?? [],
      }),
    )
    .digest("hex");
}

async function loadEvidence(
  ownerId: string,
  projectId: string,
  ids: readonly string[],
  transaction: Transaction | null,
  requirePublic: boolean,
) {
  const sources = await readWorkEntryEvidence(ownerId, ids, transaction);
  return sources.map((source) => {
    if (
      !source ||
      source.projectId !== projectId ||
      (requirePublic &&
        (source.visibility !== "public" || source.agentDrafted === true))
    ) {
      throw new BuildInvalid(
        "Selected work evidence is missing, private, unapproved or belongs to another Project",
      );
    }
    return {
      workEntryId: source.workEntryId,
      title: source.title,
      links: source.evidenceLinks ?? [],
      fingerprint: evidenceFingerprint(source),
    };
  });
}

export async function listOwnedExhibits(actorId: string) {
  return store.listOwner(actorId);
}

export async function executeExhibit(actorId: string, command: ExhibitCommand) {
  const now = new Date().toISOString();
  return store.mutate(
    command.id,
    actorId,
    command.expectedRevision,
    async (current, transaction) => {
      const meta = {
        id: command.id,
        ownerId: actorId,
        revision: command.expectedRevision + 1,
        createdAt: current?.createdAt ?? now,
        updatedAt: now,
      };
      if (command.action === "withdraw") {
        if (!current) {
          throw new BuildForbidden();
        }
        return { ...current, ...meta, publication: "withdrawn" as const };
      }
      const reference =
        command.action === "save" ? command.project : current?.project;
      if (!reference) {
        throw new BuildForbidden();
      }
      if (
        current &&
        (reference.ownerId !== current.project.ownerId ||
          reference.projectId !== current.project.projectId)
      ) {
        throw new BuildInvalid(
          "An exhibit cannot be moved to a different Project",
        );
      }
      const project = await requireProjectAccess(
        transaction,
        reference,
        actorId,
      );
      const ids =
        command.action === "save"
          ? command.workEntryIds
          : (current?.evidence.map((item) => item.workEntryId) ?? []);
      const evidence = await loadEvidence(
        reference.ownerId,
        reference.projectId,
        ids,
        transaction,
        command.action === "publish",
      );
      const askId =
        command.action === "save" ? command.askId : (current?.askId ?? null);
      if (askId) {
        const ask = await readAskLinkSource(askId, transaction);
        if (
          !ask ||
          !ask.published ||
          ask.ownerId !== actorId ||
          ask.project.projectId !== reference.projectId ||
          ask.project.ownerId !== reference.ownerId
        ) {
          throw new BuildInvalid(
            "The follow-up ask must be one of this Project's published asks",
          );
        }
      }
      if (command.action === "publish") {
        if (!current || project.privacy !== "public") {
          throw new BuildInvalid(
            "Save an exhibit and make its source Project public before publishing",
          );
        }
        if (
          current.title !== project.title ||
          current.sourceFingerprint !== exhibitFingerprint(current) ||
          JSON.stringify(evidence) !== JSON.stringify(current.evidence)
        ) {
          throw new BuildInvalid(
            "The source evidence changed. Save and review the exhibit again",
          );
        }
      }
      const details =
        command.action === "save" ? command.details : current?.details;
      if (!details) {
        throw new BuildForbidden();
      }
      const saved = {
        ...meta,
        project: reference,
        title: project.title,
        details,
        evidence,
        askId,
        publication:
          command.action === "publish"
            ? ("published" as const)
            : ("draft" as const),
        approvedAt: command.action === "publish" ? now : null,
      };
      return { ...saved, sourceFingerprint: exhibitFingerprint(saved) };
    },
  );
}

async function resolvePublicExhibit(
  record: z.infer<typeof exhibitRecordSchema>,
) {
  if (record.publication !== "published") {
    return null;
  }
  const project = await currentPublicProject(record.project);
  if (project?.title !== record.title) {
    return null;
  }
  try {
    const evidence = await loadEvidence(
      record.project.ownerId,
      record.project.projectId,
      record.evidence.map((item) => item.workEntryId),
      null,
      true,
    );
    if (JSON.stringify(evidence) !== JSON.stringify(record.evidence)) {
      return null;
    }
  } catch (error) {
    if (error instanceof BuildInvalid) {
      return null;
    }
    throw error;
  }
  // An ask that is no longer public is not linked: the link would be a 404.
  const askIsPublic = record.askId
    ? (await getPublicAsk(record.askId)) !== null
    : true;
  return publicExhibit(record, askIsPublic);
}

export async function getPublicExhibit(id: string) {
  if (!publicProfilesOpen()) {
    return null;
  }
  const record = await store.get(id);
  return record ? resolvePublicExhibit(record) : null;
}

export async function listPublicExhibits(
  cursor: string | null,
  scienceFairOnly = false,
) {
  if (!publicProfilesOpen()) {
    return { exhibits: [], nextCursor: null };
  }
  const page = await store.listPublished(cursor);
  const exhibits = await Promise.all(
    page.records
      .filter(
        (record) => !scienceFairOnly || record.details.allowScienceFairDisplay,
      )
      .map(resolvePublicExhibit),
  );
  return {
    exhibits: exhibits.filter((record) => record !== null),
    nextCursor: page.nextCursor,
  };
}
