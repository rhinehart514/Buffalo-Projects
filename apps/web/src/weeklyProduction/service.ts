import "server-only";

import { productionRecordSchema, type ProductionCommand } from "./contracts";
import { publicOutput, validateOutputDates } from "./core";
import { outputSourceFingerprint } from "./sourceEvidence";

import { BuildForbidden, BuildInvalid } from "@/lib/operationErrors";
import {
  currentPublicProject,
  requireProjectAccess,
} from "@/projects/authority";
import { createPublishedStore } from "@/projects/ownedRecords";

const store = createPublishedStore(
  "weeklyProductionOutputs",
  productionRecordSchema,
);
export async function listOwnedOutputs(actorId: string) {
  return store.listOwner(actorId);
}

export async function executeProduction(
  actorId: string,
  command: ProductionCommand,
) {
  const now = new Date();
  return store.mutate(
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
          "An output cannot be moved to a different project",
        );
      }
      const project = await requireProjectAccess(
        transaction,
        reference,
        actorId,
      );
      const details =
        command.action === "save" ? command.details : current?.details;
      if (!details) {
        throw new BuildInvalid("Save an output before publishing");
      }
      try {
        validateOutputDates(details, now);
      } catch (error) {
        throw new BuildInvalid(
          error instanceof Error ? error.message : "Invalid dates",
        );
      }
      if (current && details.week !== current.details.week) {
        throw new BuildInvalid(
          "An output's week cannot be moved to hide a missed week",
        );
      }
      if (command.action === "publish" && project.privacy !== "public") {
        throw new BuildInvalid(
          "Publish the underlying Project before its public output, or keep this record private",
        );
      }
      return {
        ...meta,
        project: reference,
        details,
        publication:
          command.action === "publish"
            ? ("published" as const)
            : ("draft" as const),
        sourceFingerprint: outputSourceFingerprint(project),
        approvedAt: command.action === "publish" ? now.toISOString() : null,
      };
    },
  );
}

export async function listPublicOutputs(cursor: string | null) {
  const page = await store.listPublished(cursor);
  const admitted = await Promise.all(
    page.records.map(async (record) =>
      (await currentPublicProject(
        record.project,
        record.sourceFingerprint,
        undefined,
        outputSourceFingerprint,
      ))
        ? publicOutput(record)
        : null,
    ),
  );
  return {
    outputs: admitted.filter((record) => record !== null),
    nextCursor: page.nextCursor,
  };
}

export async function getPublicOutput(id: string) {
  const record = await store.get(id);
  if (
    !record ||
    !(await currentPublicProject(
      record.project,
      record.sourceFingerprint,
      undefined,
      outputSourceFingerprint,
    ))
  ) {
    return null;
  }
  return publicOutput(record);
}
