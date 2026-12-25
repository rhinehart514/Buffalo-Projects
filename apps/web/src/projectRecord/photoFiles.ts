import "server-only";

import type { Firestore } from "firebase-admin/firestore";
import { getStorage } from "firebase-admin/storage";
import { z } from "zod";

import { RECORD_COLLECTIONS } from "./collectionsStore";
import { PHOTO_FOLDER } from "./photo";

/*
 * Where a project's photos are kept, and how all of them go with it. It stands
 * apart from photoStore so deleting a project never needs the project's store.
 */

export const storedPhotoSchema = z.object({
  projectId: z.string(),
  addedBy: z.string(),
  day: z.string(),
  words: z.string().nullable(),
  addedAt: z.string(),
});
export type StoredPhoto = z.infer<typeof storedPhotoSchema>;

export const photosOf = (db: Firestore) =>
  db.collection(RECORD_COLLECTIONS.photos);

export const photosHeldBy = (db: Firestore, projectId: string) =>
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

export const photoFileOf = (
  id: string,
  { addedBy, projectId }: Pick<StoredPhoto, "addedBy" | "projectId">,
) => photoBucket.file(`${PHOTO_FOLDER}/${addedBy}/${projectId}/${id}.webp`);

/** Every photo of a project that is being deleted, files first. */
export async function deleteProjectPhotos(
  db: Firestore,
  projectId: string,
): Promise<void> {
  const held = await photosHeldBy(db, projectId).get();
  for (const doc of held.docs) {
    const stored = storedPhotoSchema.safeParse(doc.data()).data;
    if (stored) {
      await photoFileOf(doc.id, stored).delete({ ignoreNotFound: true });
    }
    await doc.ref.delete();
  }
}
