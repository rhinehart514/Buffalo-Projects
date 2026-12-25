import "server-only";

import { randomUUID } from "node:crypto";

import type { Firestore } from "firebase-admin/firestore";
import { getStorage } from "firebase-admin/storage";
import { z } from "zod";

import { RECORD_COLLECTIONS } from "./collectionsStore";
import { authorize, RecordRuleBroken, type ActorGrant } from "./core";
import {
  PHOTO_FOLDER,
  PHOTOS_MAX,
  photoDaySchema,
  photoWordsSchema,
  type ProjectPhoto,
} from "./photo";
import { PHOTO_TYPE, photoToKeep } from "./photoImage";
import { loadProject } from "./store";

import { todayIso } from "@/time/buffaloDate";

/*
 * Dated photos of the real thing, for the project's own people. The document
 * names the person and the project, so a photo goes with either; the file
 * sits under its person, in a folder no browser may open (storage.rules), and
 * leaves only through the project's own route.
 */

const storedSchema = z.object({
  projectId: z.string(),
  addedBy: z.string(),
  day: z.string(),
  words: z.string().nullable(),
  addedAt: z.string(),
});
type StoredPhoto = z.infer<typeof storedSchema>;

const photosOf = (db: Firestore) => db.collection(RECORD_COLLECTIONS.photos);

const heldBy = (db: Firestore, projectId: string) =>
  photosOf(db).where("projectId", "==", projectId);

/** What the store does with a photo's file. */
interface PhotoFile {
  save(
    bytes: Buffer,
    options: {
      resumable: boolean;
      metadata: { contentType: string; cacheControl: string };
    },
  ): Promise<void>;
  exists(): Promise<[boolean]>;
  download(): Promise<[Buffer]>;
  delete(options: { ignoreNotFound: boolean }): Promise<void | [object]>;
}

/** The bucket, opened only when a file is asked for. */
export const photoBucket = {
  file: (path: string): PhotoFile => getStorage().bucket().file(path),
};

const fileOf = (
  id: string,
  { addedBy, projectId }: Pick<StoredPhoto, "addedBy" | "projectId">,
) => photoBucket.file(`${PHOTO_FOLDER}/${addedBy}/${projectId}/${id}.webp`);

/** Newest day first; two on one day, the last added first. */
function newestFirst(a: ProjectPhoto, b: ProjectPhoto): number {
  return b.day.localeCompare(a.day) || b.addedAt.localeCompare(a.addedAt);
}

export async function readPhotos(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
): Promise<ProjectPhoto[]> {
  authorize(grant, await loadProject(db, projectId), "read");
  const held = await heldBy(db, projectId).limit(PHOTOS_MAX).get();
  return held.docs
    .flatMap((doc) => {
      const stored = storedSchema.safeParse(doc.data()).data;
      if (!stored) {
        return [];
      }
      const { day, words, addedBy, addedAt } = stored;
      return [{ id: doc.id, day, words, addedBy, addedAt }];
    })
    .sort(newestFirst);
}

/**
 * Keep one photo. The file is written first and taken back when the document
 * can't be, so nothing is ever listed without its picture, and someone who
 * left the project meanwhile leaves no file behind.
 */
export async function addPhoto(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  given: {
    readonly file: Uint8Array;
    readonly day: string;
    readonly words: string;
  },
  now: Date,
): Promise<ProjectPhoto> {
  authorize(grant, await loadProject(db, projectId), "record");
  const stored: StoredPhoto = {
    projectId,
    addedBy: grant.principalId,
    day: photoDaySchema(todayIso(now)).parse(given.day),
    words: photoWordsSchema.parse(given.words),
    addedAt: now.toISOString(),
  };
  const picture = await photoToKeep(given.file);
  const id = randomUUID();
  const file = fileOf(id, stored);
  await file.save(picture, {
    resumable: false,
    metadata: {
      contentType: PHOTO_TYPE,
      cacheControl: "private, no-store",
    },
  });
  try {
    await db.runTransaction(async (tx) => {
      authorize(grant, await loadProject(db, projectId, tx), "record");
      const held = await tx.get(heldBy(db, projectId).limit(PHOTOS_MAX));
      if (held.docs.length >= PHOTOS_MAX) {
        throw new RecordRuleBroken(
          "invalid",
          `A project holds ${PHOTOS_MAX} photos. Delete one first.`,
        );
      }
      tx.set(photosOf(db).doc(id), stored);
    });
  } catch (error) {
    await file.delete({ ignoreNotFound: true }).catch(() => undefined);
    throw error;
  }
  const { day, words, addedBy, addedAt } = stored;
  return { id, day, words, addedBy, addedAt };
}

/** One of this project's photos, for someone on it. */
async function photoFor(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  id: string,
) {
  const project = await loadProject(db, projectId);
  authorize(grant, project, "read");
  const doc = await photosOf(db).doc(id).get();
  const stored = storedSchema.safeParse(doc.data()).data;
  if (stored?.projectId !== projectId) {
    throw new RecordRuleBroken("not-found", "That photo is gone");
  }
  return { project, ref: doc.ref, stored };
}

/** The picture itself. */
export async function readPhotoFile(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  id: string,
): Promise<Buffer> {
  const { stored } = await photoFor(db, grant, projectId, id);
  const file = fileOf(id, stored);
  const [there] = await file.exists();
  if (!there) {
    throw new RecordRuleBroken("not-found", "That photo is gone");
  }
  const [picture] = await file.download();
  return picture;
}

/** Whoever added it takes it away, or an owner of the project does. */
export async function deletePhoto(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  id: string,
): Promise<void> {
  const { project, ref, stored } = await photoFor(db, grant, projectId, id);
  if (
    stored.addedBy !== grant.principalId &&
    project.members[grant.principalId] !== "owner"
  ) {
    throw new RecordRuleBroken(
      "forbidden",
      "Only the person who added it or an owner can delete it",
    );
  }
  await fileOf(id, stored).delete({ ignoreNotFound: true });
  await ref.delete();
}

/** Every photo of a project that is being deleted, files first. */
export async function deleteProjectPhotos(
  db: Firestore,
  projectId: string,
): Promise<void> {
  const held = await heldBy(db, projectId).get();
  for (const doc of held.docs) {
    const stored = storedSchema.safeParse(doc.data()).data;
    if (stored) {
      await fileOf(doc.id, stored).delete({ ignoreNotFound: true });
    }
    await doc.ref.delete();
  }
}
