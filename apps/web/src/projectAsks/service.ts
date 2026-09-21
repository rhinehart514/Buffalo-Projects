import "server-only";

import { createHash } from "node:crypto";

import { askRecordSchema, type AskCommand } from "./contracts";
import { askIsOpen, publicAsk, validateAskExpiry } from "./core";

import {
  BuildForbidden,
  BuildInvalid,
  createOwnedStore,
  currentPublicProject,
  projectFingerprint,
  requireProjectAccess,
} from "@/building/store";

export const askStore = createOwnedStore(
  "projectAskPublications",
  askRecordSchema,
);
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
        if (!current) {throw new BuildForbidden();}
        return { ...current, ...meta, publication: "withdrawn" as const };
      }
      if (command.action === "resolve") {
        if (!current) {throw new BuildForbidden();}
        return {
          ...current,
          ...meta,
          lifecycle: "resolved" as const,
          resolution: command.resolution || null,
        };
      }
      const reference =
        command.action === "save" ? command.project : current?.project;
      if (!reference) {throw new BuildForbidden();}
      const project = await requireProjectAccess(
        transaction,
        reference,
        actorId,
      );
      const text = project.currentAsk?.trim();
      if (!text)
        {throw new BuildInvalid("Add the current ask to your Project first");}
      const expiresOn =
        command.action === "save" ? command.expiresOn : current?.expiresOn;
      if (!expiresOn) {throw new BuildForbidden();}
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
          current.sourceFingerprint !== projectFingerprint(project)
        ) {
          throw new BuildInvalid(
            "The Project changed. Save and review the ask again before publishing",
          );
        }
        if (project.privacy !== "public")
          {throw new BuildInvalid(
            "The source Project must be public before this ask is published",
          );}
        if (current.lifecycle !== "open")
          {throw new BuildInvalid("Save a new draft to reopen a resolved ask");}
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
        sourceFingerprint: projectFingerprint(project),
        approvedAt: command.action === "publish" ? now.toISOString() : null,
      };
    },
  );
}

export async function listPublicAsks(cursor: string | null, query = "") {
  const now = new Date();
  const page = await askStore.listPublished(cursor);
  const words = query.trim().toLowerCase().split(/\s+/u).filter(Boolean);
  const values = await Promise.all(
    page.records.map(async (ask) => {
      if (!askIsOpen(ask, now)) {return null;}
      if (
        !words.every((word) =>
          `${ask.title} ${ask.text}`.toLowerCase().includes(word),
        )
      )
        {return null;}
      return (await currentPublicProject(ask.project, ask.sourceFingerprint))
        ? publicAsk(ask, now)
        : null;
    }),
  );
  return {
    asks: values.filter((ask) => ask !== null),
    nextCursor: page.nextCursor,
  };
}

export async function getPublicAsk(id: string) {
  const ask = await askStore.get(id);
  if (!ask || !(await currentPublicProject(ask.project, ask.sourceFingerprint)))
    {return null;}
  return publicAsk(ask, new Date());
}
