import "server-only";

import { createHash } from "node:crypto";

import { publicUrlSchema } from "@buffalo/schema";
import type { Transaction } from "firebase-admin/firestore";
import { z } from "zod";

import { exhibitRecordSchema, type ExhibitCommand } from "./contracts";
import { publicExhibit } from "./core";
import { exhibitSourceFingerprint } from "./sourceEvidence";

import { BuildForbidden, BuildInvalid } from "@/lib/operationErrors";
import { askRecordSchema } from "@/projectAsks/contracts";
import { projectAskId } from "@/projectAsks/service";
import {
  currentPublicProject,
  requireProjectAccess,
} from "@/projects/authority";
import { createPublishedStore } from "@/projects/ownedRecords";
import { adminDb } from "@/services/firebaseAdmin";

const store = createPublishedStore("projectExhibits", exhibitRecordSchema);
const sourceEvidenceSchema = z.object({
  title: z.string().min(1).max(200),
  projectId: z.string(),
  visibility: z.enum(["public", "private"]),
  evidenceLinks: z.array(publicUrlSchema).max(12).nullish(),
  agentDrafted: z.boolean().optional(),
});

function evidenceFingerprint(evidence: z.infer<typeof sourceEvidenceSchema>) {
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
  const snapshots = await Promise.all(
    [...new Set(ids)].map(async (id) => {
      const ref = adminDb
        .collection("builders")
        .doc(ownerId)
        .collection("workEntries")
        .doc(id);
      return transaction ? transaction.get(ref) : ref.get();
    }),
  );
  return snapshots.map((snapshot) => {
    const parsed = sourceEvidenceSchema.safeParse(snapshot.data());
    if (
      !snapshot.exists ||
      !parsed.success ||
      parsed.data.projectId !== projectId ||
      (requirePublic &&
        (parsed.data.visibility !== "public" ||
          parsed.data.agentDrafted === true))
    ) {
      throw new BuildInvalid(
        "Selected work evidence is missing, private, unapproved or belongs to another Project",
      );
    }
    return {
      workEntryId: snapshot.id,
      title: parsed.data.title,
      links: parsed.data.evidenceLinks ?? [],
      fingerprint: evidenceFingerprint(parsed.data),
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
        if (askId !== projectAskId(reference.ownerId, reference.projectId)) {
          throw new BuildInvalid(
            "The follow-up ask must belong to this Project",
          );
        }
        const askDocument = await transaction.get(
          adminDb.collection("projectAskPublications").doc(askId),
        );
        const ask = askRecordSchema.safeParse(askDocument.data());
        if (!ask.success || ask.data.ownerId !== actorId) {
          throw new BuildInvalid("Save the Project ask before linking it");
        }
      }
      if (command.action === "publish") {
        if (!current || project.privacy !== "public") {
          throw new BuildInvalid(
            "Save an exhibit and make its source Project public before publishing",
          );
        }
        if (
          current.sourceFingerprint !== exhibitSourceFingerprint(project) ||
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
      return {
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
        sourceFingerprint: exhibitSourceFingerprint(project),
        approvedAt: command.action === "publish" ? now : null,
      };
    },
  );
}

async function resolvePublicExhibit(
  record: z.infer<typeof exhibitRecordSchema>,
) {
  if (
    record.publication !== "published" ||
    !(await currentPublicProject(
      record.project,
      record.sourceFingerprint,
      undefined,
      exhibitSourceFingerprint,
    ))
  ) {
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
  return publicExhibit(record);
}

export async function getPublicExhibit(id: string) {
  const record = await store.get(id);
  return record ? resolvePublicExhibit(record) : null;
}

export async function listPublicExhibits(
  cursor: string | null,
  scienceFairOnly = false,
) {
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
