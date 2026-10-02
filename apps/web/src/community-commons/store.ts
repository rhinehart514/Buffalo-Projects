import "server-only";
import { createHash } from "node:crypto";
import { gunzipSync } from "node:zlib";

import type { Firestore } from "firebase-admin/firestore";
import { z } from "zod";

import { createRelevanceSearch, type RelevantPeople } from "./relevance";
import { searchPeople } from "./search";
import {
  IndexedPersonSchema,
  ManifestSchema,
  PersonDetailSchema,
  type IndexedPerson,
  type Manifest,
} from "./types";

import { adminDb } from "@/services/firebaseAdmin";

const versionSchema = z.string().regex(/^[\w-]+$/);
const chunkSchema = z.instanceof(Buffer);

export type CommonsStore = ReturnType<typeof createCommonsStore>;

/** Server-only adapter: callers must authorize their consumer before invoking it. */
export function createCommonsStore(
  database: Firestore = adminDb,
  relevance: RelevantPeople = createRelevanceSearch(database),
) {
  let cached:
    | {
        expires: number;
        data: Promise<{ manifest: Manifest; index: IndexedPerson[] }>;
      }
    | undefined;
  async function readObject<T>(
    manifest: Manifest,
    name: string,
    schema: z.ZodType<T>,
  ): Promise<T> {
    const expected = manifest.files[name];
    if (!expected) {
      throw new Error("Missing Commons object");
    }
    const refs = Array.from({ length: expected.chunks }, (_, n) =>
      database
        .collection("communityCommonsSnapshots")
        .doc(manifest.version)
        .collection("objects")
        .doc(`${name}.${String(n).padStart(4, "0")}`),
    );
    const docs = await database.getAll(...refs);
    const raw = Buffer.concat(
      docs.map((doc) => chunkSchema.parse(doc.get("bytes"))),
    );
    if (createHash("sha256").update(raw).digest("hex") !== expected.sha256) {
      throw new Error("Commons integrity check failed");
    }
    return schema.parse(JSON.parse(gunzipSync(raw).toString()));
  }
  async function snapshot() {
    if (!cached || cached.expires < Date.now()) {
      const data = (async () => {
        const head = await database
          .collection("communityCommonsConfig")
          .doc("current")
          .get();
        const version = versionSchema.safeParse(head.get("version"));
        if (!version.success) {
          throw new Error("Commons snapshot is not published");
        }
        const snapshotDoc = await database
          .collection("communityCommonsSnapshots")
          .doc(version.data)
          .get();
        if (snapshotDoc.get("status") !== "verified") {
          throw new Error("Commons snapshot is not verified");
        }
        const manifest = ManifestSchema.safeParse(snapshotDoc.get("manifest"));
        if (!manifest.success) {
          throw new Error("Unsupported Commons snapshot");
        }
        const index = await readObject(
          manifest.data,
          "index.json.gz",
          z.array(IndexedPersonSchema),
        );
        if (index.length !== manifest.data.counts["profiles"]) {
          throw new Error("Commons record count mismatch");
        }
        return { manifest: manifest.data, index };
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
  return {
    async findPeople(query: string, collector: string, page: number) {
      const { manifest, index } = await snapshot();
      return searchPeople(index, manifest, query, collector, page);
    },
    async readPerson(id: string) {
      if (!/^person_[a-f0-9]+$/.test(id)) {
        return null;
      }
      const { manifest, index } = await snapshot();
      if (!index.some((person) => person.id === id)) {
        return null;
      }
      const shard = createHash("sha256").update(id).digest("hex").slice(0, 2);
      const people = await readObject(
        manifest,
        `people-${shard}.json.gz`,
        z.record(z.string(), PersonDetailSchema),
      );
      return people[id] ?? null;
    },
    async findRelevantPeople(
      query: string,
      collector: string,
      page: number,
      session: string,
    ) {
      const { manifest, index } = await snapshot();
      return relevance(index, manifest, query, collector, page, session);
    },
  };
}
