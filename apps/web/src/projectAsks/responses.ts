import "server-only";

import { createHash } from "node:crypto";

import {
  askRecordSchema,
  responseRecordSchema,
  type ResponseCommand,
} from "./contracts";
import { askIsOpen } from "./core";
import { responseForParticipant } from "./responseProjection";
import { askSourceFingerprint } from "./sourceEvidence";

import { isBuilderAccountDisabled } from "@/domain/builderStatus";
import { publicProfilesOpen } from "@/domain/publicProfiles";
import {
  BuildConflict,
  BuildForbidden,
  BuildInvalid,
} from "@/lib/operationErrors";
import { requireProjectAccess } from "@/projects/authority";
import { createOwnedStore } from "@/projects/ownedRecords";
import { adminDb } from "@/services/firebaseAdmin";

const store = createOwnedStore("projectAskResponses", responseRecordSchema);
const records = () => adminDb.collection("projectAskResponses");

export async function listAskResponses(actorId: string) {
  const [sent, received] = await Promise.all([
    store.listOwner(actorId),
    records().where("recipientId", "==", actorId).limit(100).get(),
  ]);
  return {
    sent: sent.map(responseForParticipant),
    received: received.docs.flatMap((document) => {
      const parsed = responseRecordSchema.safeParse(document.data());
      return parsed.success &&
        parsed.data.id === document.id &&
        parsed.data.recipientId === actorId &&
        parsed.data.status !== "withdrawn"
        ? [responseForParticipant(parsed.data)]
        : [];
    }),
  };
}

async function mutateAskResponse(actorId: string, command: ResponseCommand) {
  const now = new Date();
  if (command.action === "respond") {
    const id = createHash("sha256")
      .update(JSON.stringify([command.askId, actorId]))
      .digest("hex");
    return store.mutate(
      id,
      actorId,
      command.expectedRevision,
      async (current, transaction) => {
        const source = await transaction.get(
          adminDb.collection("projectAskPublications").doc(command.askId),
        );
        const ask = askRecordSchema.safeParse(source.data());
        // While public pages are closed, an ask takes no new replies.
        if (
          !publicProfilesOpen() ||
          !ask.success ||
          ask.data.id !== command.askId ||
          !askIsOpen(ask.data, now)
        ) {
          throw new BuildForbidden();
        }
        if (ask.data.ownerId === actorId) {
          throw new BuildInvalid("You cannot respond to your own ask");
        }
        const project = await requireProjectAccess(
          transaction,
          ask.data.project,
          ask.data.ownerId,
        );
        if (
          project.privacy !== "public" ||
          askSourceFingerprint(project) !== ask.data.sourceFingerprint
        ) {
          throw new BuildForbidden();
        }
        return {
          id,
          ownerId: actorId,
          revision: command.expectedRevision + 1,
          createdAt: current?.createdAt ?? now.toISOString(),
          updatedAt: now.toISOString(),
          askId: command.askId,
          recipientId: ask.data.ownerId,
          askRevision: ask.data.revision,
          senderName: command.senderName,
          message: command.message,
          recipientReply: null,
          status: "sent" as const,
        };
      },
    );
  }
  if (command.action === "withdraw") {
    return store.mutate(
      command.id,
      actorId,
      command.expectedRevision,
      (current) => {
        if (!current) {
          throw new BuildForbidden();
        }
        return {
          ...current,
          revision: command.expectedRevision + 1,
          updatedAt: now.toISOString(),
          senderName: "",
          message: "",
          recipientReply: null,
          status: "withdrawn" as const,
        };
      },
    );
  }
  return adminDb.runTransaction(async (transaction) => {
    const [document, actor] = await Promise.all([
      transaction.get(records().doc(command.id)),
      transaction.get(adminDb.collection("builders").doc(actorId)),
    ]);
    const parsed = responseRecordSchema.safeParse(document.data());
    if (
      !actor.exists ||
      isBuilderAccountDisabled(actor.data() ?? {}) ||
      !parsed.success ||
      parsed.data.id !== command.id ||
      parsed.data.recipientId !== actorId ||
      parsed.data.status === "withdrawn"
    ) {
      throw new BuildForbidden();
    }
    const current = parsed.data;
    if (current.revision !== command.expectedRevision) {
      throw new BuildConflict("The response changed. Reload before replying.");
    }
    // Account deletion is a shared-exchange boundary, not just a public-page filter.
    const sender = await transaction.get(
      adminDb.collection("builders").doc(current.ownerId),
    );
    if (!sender.exists || isBuilderAccountDisabled(sender.data() ?? {})) {
      throw new BuildForbidden();
    }
    const next = responseRecordSchema.parse({
      ...current,
      revision: current.revision + 1,
      updatedAt: now.toISOString(),
      status: command.action === "reply" ? "replied" : "closed",
      recipientReply:
        command.action === "reply" ? command.message : current.recipientReply,
    });
    transaction.set(records().doc(command.id), next);
    return next;
  });
}

export async function executeAskResponse(
  actorId: string,
  command: ResponseCommand,
) {
  return responseForParticipant(await mutateAskResponse(actorId, command));
}
