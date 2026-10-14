import "server-only";

import { createHash } from "node:crypto";

import type { Firestore, Transaction } from "firebase-admin/firestore";
import { z } from "zod";

import type { OwnedRecord, ProjectReference } from "./contracts";

import { isBuilderAccountDisabled } from "@/domain/builderStatus";
import { projectDocument } from "@/projects/repository";
import { adminDb } from "@/services/firebaseAdmin";

export class BuildConflict extends Error {}
export class BuildForbidden extends Error {}
export class BuildInvalid extends Error {}

const projectAuthoritySchema = z.object({
  title: z.string(),
  privacy: z.enum(["public", "private", "link", "encrypted"]),
  currentAsk: z.string().nullish(),
  coOwnerIds: z.array(z.string()).nullish(),
  collaboratorIds: z.array(z.string()).nullish(),
});
export type ProjectAuthority = z.infer<typeof projectAuthoritySchema>;

export function projectFingerprint(project: ProjectAuthority): string {
  return createHash("sha256")
    .update(
      JSON.stringify({
        title: project.title,
        currentAsk: project.currentAsk ?? "",
      }),
    )
    .digest("hex");
}

/** Collection access stays lazy so importing a route never requires service credentials. */
export function createOwnedStore<T extends OwnedRecord>(
  collection: string,
  schema: z.ZodType<T>,
  database: Firestore = adminDb,
) {
  const records = () => database.collection(collection);
  return {
    async get(id: string): Promise<T | null> {
      const document = await records().doc(id).get();
      if (!document.exists) {
        return null;
      }
      const parsed = schema.safeParse(document.data());
      return parsed.success && parsed.data.id === document.id
        ? parsed.data
        : null;
    },
    async listOwner(ownerId: string): Promise<T[]> {
      const snapshot = await records()
        .where("ownerId", "==", ownerId)
        .limit(100)
        .get();
      return snapshot.docs.flatMap((document) => {
        const parsed = schema.safeParse(document.data());
        return parsed.success &&
          parsed.data.id === document.id &&
          parsed.data.ownerId === ownerId
          ? [parsed.data]
          : [];
      });
    },
    async listPublished(
      after: string | null = null,
    ): Promise<{ records: T[]; nextCursor: string | null }> {
      let query = records()
        .where("publication", "==", "published")
        .orderBy("__name__")
        .limit(51);
      if (after) {
        query = query.startAfter(after);
      }
      const snapshot = await query.get();
      const page = snapshot.docs.slice(0, 50);
      return {
        records: page.flatMap((document) => {
          const parsed = schema.safeParse(document.data());
          return parsed.success && parsed.data.id === document.id
            ? [parsed.data]
            : [];
        }),
        nextCursor:
          snapshot.docs.length > 50 ? (page.at(-1)?.id ?? null) : null,
      };
    },
    async mutate(
      id: string,
      actorId: string,
      expectedRevision: number,
      update: (current: T | null, transaction: Transaction) => T | Promise<T>,
    ): Promise<T> {
      return database.runTransaction(async (transaction) => {
        const [document, actor] = await Promise.all([
          transaction.get(records().doc(id)),
          transaction.get(database.collection("builders").doc(actorId)),
        ]);
        if (!actor.exists || isBuilderAccountDisabled(actor.data() ?? {})) {
          throw new BuildForbidden("Account is unavailable");
        }
        const current = document.exists ? schema.parse(document.data()) : null;
        if (current && (current.id !== id || current.ownerId !== actorId)) {
          throw new BuildForbidden("Record is unavailable");
        }
        if ((current?.revision ?? 0) !== expectedRevision) {
          throw new BuildConflict(
            "This record changed. Reload before editing.",
          );
        }
        const next = schema.parse(await update(current, transaction));
        if (
          next.id !== id ||
          next.ownerId !== actorId ||
          next.revision !== expectedRevision + 1 ||
          (current && next.createdAt !== current.createdAt)
        ) {
          throw new BuildInvalid("Record identity cannot change");
        }
        transaction.set(records().doc(id), next);
        return next;
      });
    },
  };
}

/** Grant and account state are read inside the same transaction as the write. */
export async function requireProjectAccess(
  transaction: Transaction,
  reference: ProjectReference,
  actorId: string,
  access: "owner" | "edit" | "read" = "owner",
  database: Firestore = adminDb,
): Promise<ProjectAuthority> {
  const [owner, document] = await Promise.all([
    transaction.get(database.collection("builders").doc(reference.ownerId)),
    transaction.get(
      projectDocument(reference.ownerId, reference.projectId, database),
    ),
  ]);
  if (
    !owner.exists ||
    isBuilderAccountDisabled(owner.data() ?? {}) ||
    !document.exists
  ) {
    throw new BuildForbidden("Project is unavailable");
  }
  const parsed = projectAuthoritySchema.safeParse(document.data());
  if (!parsed.success) {
    throw new BuildForbidden("Project is unavailable");
  }
  const project = parsed.data;
  const owns = reference.ownerId === actorId;
  const edits = owns || project.coOwnerIds?.includes(actorId) === true;
  const reads = edits || project.collaboratorIds?.includes(actorId) === true;
  if (!(access === "owner" ? owns : access === "edit" ? edits : reads)) {
    throw new BuildForbidden("Project access is required");
  }
  return project;
}

/**
 * Batched form of currentPublicProject for list reads: one getAll for every
 * distinct owner and Project instead of two reads per record.
 */
export async function currentPublicProjects(
  entries: readonly {
    readonly reference: ProjectReference;
    readonly fingerprint: string;
  }[],
  database: Firestore = adminDb,
): Promise<boolean[]> {
  if (entries.length === 0) {
    return [];
  }
  const ownerRefs = new Map(
    entries.map(({ reference }) => [
      reference.ownerId,
      database.collection("builders").doc(reference.ownerId),
    ]),
  );
  const projectRefs = new Map(
    entries.map(({ reference }) => [
      `${reference.ownerId}/${reference.projectId}`,
      projectDocument(reference.ownerId, reference.projectId, database),
    ]),
  );
  const documents = await database.getAll(
    ...ownerRefs.values(),
    ...projectRefs.values(),
  );
  const byPath = new Map(
    documents.map((document) => [document.ref.path, document]),
  );
  return entries.map(({ reference, fingerprint }) => {
    const owner = byPath.get(ownerRefs.get(reference.ownerId)?.path ?? "");
    const document = byPath.get(
      projectRefs.get(`${reference.ownerId}/${reference.projectId}`)?.path ??
        "",
    );
    if (!owner?.exists || !document?.exists) {
      return false;
    }
    const project = projectAuthoritySchema.safeParse(document.data());
    return (
      !isBuilderAccountDisabled(owner.data() ?? {}) &&
      project.success &&
      project.data.privacy === "public" &&
      projectFingerprint(project.data) === fingerprint
    );
  });
}

/** Every public read checks current source visibility; no CDN stores private authority. */
export async function currentPublicProject(
  reference: ProjectReference,
  fingerprint: string,
  database: Firestore = adminDb,
): Promise<boolean> {
  const [owner, document] = await Promise.all([
    database.collection("builders").doc(reference.ownerId).get(),
    projectDocument(reference.ownerId, reference.projectId, database).get(),
  ]);
  const project = projectAuthoritySchema.safeParse(document.data());
  return (
    owner.exists &&
    !isBuilderAccountDisabled(owner.data() ?? {}) &&
    document.exists &&
    project.success &&
    project.data.privacy === "public" &&
    projectFingerprint(project.data) === fingerprint
  );
}
