import "server-only";
import { createHash } from "node:crypto";
import { gunzipSync } from "node:zlib";

import { relevantPeople } from "./relevance";
import { searchPeople } from "./search";
import type { IndexedPerson, Manifest, PersonDetail } from "./types";

import { adminDb } from "@/services/firebaseAdmin";
let cached:
  | {
      expires: number;
      data: Promise<{ manifest: Manifest; index: IndexedPerson[] }>;
    }
  | undefined;
async function readObject<T>(manifest: Manifest, name: string): Promise<T> {
  const expected = manifest.files[name];
  if (!expected) {
    throw new Error("Missing Commons object");
  }
  const refs = Array.from({ length: expected.chunks }, (_, n) =>
    adminDb
      .collection("communityCommonsSnapshots")
      .doc(manifest.version)
      .collection("objects")
      .doc(`${name}.${String(n).padStart(4, "0")}`),
  );
  const docs = await adminDb.getAll(...refs);
  const raw = Buffer.concat(docs.map((doc) => doc.get("bytes") as Buffer));
  if (createHash("sha256").update(raw).digest("hex") !== expected.sha256) {
    throw new Error("Commons integrity check failed");
  }
  return JSON.parse(gunzipSync(raw).toString()) as T;
}
async function snapshot() {
  if (!cached || cached.expires < Date.now()) {
    const data = (async () => {
      const head = await adminDb
        .collection("communityCommonsConfig")
        .doc("current")
        .get();
      const version: unknown = head.get("version");
      if (typeof version !== "string" || !/^[\w-]+$/.test(version)) {
        throw new Error("Commons snapshot is not published");
      }
      const snapshotDoc = await adminDb
        .collection("communityCommonsSnapshots")
        .doc(version)
        .get();
      if (snapshotDoc.get("status") !== "verified") {
        throw new Error("Commons snapshot is not verified");
      }
      const manifest = snapshotDoc.get("manifest") as Manifest;
      if (manifest.schemaVersion !== 1 || !/^[\w-]+$/.test(manifest.version)) {
        throw new Error("Unsupported Commons snapshot");
      }
      const index = await readObject<IndexedPerson[]>(
        manifest,
        "index.json.gz",
      );
      if (index.length !== manifest.counts["profiles"]) {
        throw new Error("Commons record count mismatch");
      }
      return { manifest, index };
    })();
    cached = { expires: Date.now() + 60_000, data };
    data.catch(() => {
      if (cached?.data === data) {
        cached = undefined;
      }
    });
  }
  return cached.data;
}
/** Server-only adapter: callers must authorize their consumer before invoking it. */
export async function findPeople(
  query: string,
  collector: string,
  page: number,
) {
  const { manifest, index } = await snapshot();
  return searchPeople(index, manifest, query, collector, page);
}
export async function readPerson(id: string) {
  if (!/^person_[a-f0-9]+$/.test(id)) {
    return null;
  }
  const { manifest, index } = await snapshot();
  if (!index.some((person) => person.id === id)) {
    return null;
  }
  const shard = createHash("sha256").update(id).digest("hex").slice(0, 2);
  const people = await readObject<Record<string, PersonDetail>>(
    manifest,
    `people-${shard}.json.gz`,
  );
  return people[id] ?? null;
}

export async function findRelevantPeople(
  query: string,
  collector: string,
  page: number,
  session: string,
) {
  const { manifest, index } = await snapshot();
  return relevantPeople(index, manifest, query, collector, page, session);
}
