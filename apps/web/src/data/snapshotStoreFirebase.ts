/**
 * The snapshot store in the project's existing Firebase Cloud Storage bucket.
 * Admin credentials bypass storage.rules, and no rule matches the snapshot
 * prefix, so browsers can neither read nor list it.
 */
import type { ServiceAccount } from "firebase-admin/app";

import type { SnapshotBackend, SnapshotSource } from "@/data/snapshotPointer";

const APP_NAME = "snapshot-store";

export async function firebaseSnapshotBackend(
  source: Extract<SnapshotSource, { kind: "storage" }>,
): Promise<SnapshotBackend> {
  const { applicationDefault, cert, getApps, initializeApp } =
    await import("firebase-admin/app");
  const { getStorage } = await import("firebase-admin/storage");
  const app =
    getApps().find((candidate) => candidate.name === APP_NAME) ??
    initializeApp(
      {
        credential: source.credentials
          ? cert(
              JSON.parse(
                Buffer.from(source.credentials, "base64").toString("utf8"),
              ) as ServiceAccount,
            )
          : applicationDefault(),
        storageBucket: source.bucket,
      },
      APP_NAME,
    );
  const bucket = getStorage(app).bucket(source.bucket);
  const file = (key: string) => bucket.file(`${source.prefix}${key}`);
  return {
    // One request per read: a missing object is a 404 from download itself,
    // not a separate exists() round trip.
    read: async (key) => {
      try {
        const [body] = await file(key).download();
        return body;
      } catch (error) {
        if (error instanceof Error && "code" in error && error.code === 404) {
          return null;
        }
        throw error;
      }
    },
    write: async (key, body, contentType) => {
      await file(key).save(body, {
        contentType,
        resumable: false,
        metadata: { cacheControl: "no-store" },
      });
    },
    list: async (prefix) => {
      const [files] = await bucket.getFiles({
        prefix: `${source.prefix}${prefix}`,
      });
      return files.map((entry) => entry.name.slice(source.prefix.length));
    },
    remove: async (key) => {
      await file(key).delete({ ignoreNotFound: true });
    },
  };
}
