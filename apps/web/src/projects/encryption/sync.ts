import {
  encryptedProjectRecordSchema,
  encryptedProjectDeleteSchema,
  encryptedVaultSchema,
} from "./contracts";
import type { EncryptedProjectRecord, EncryptedVault } from "./contracts";
import type { EncryptedProjectDeletion } from "./contracts";

export interface EncryptedProjectStore {
  read(uid: string): Promise<{
    vault: EncryptedVault | null;
    records: EncryptedProjectRecord[];
  }>;
  initialize(uid: string, vault: EncryptedVault): Promise<void>;
  save(uid: string, record: EncryptedProjectRecord): Promise<void>;
  remove(uid: string, record: EncryptedProjectDeletion): Promise<void>;
}

export class EncryptedSyncConflict extends Error {}

export function encryptedSyncHandlers(dependencies: {
  identify: (request: Request) => Promise<string | null>;
  store: EncryptedProjectStore;
}) {
  const respond = (body: unknown, status = 200) =>
    Response.json(body, {
      status,
      headers: {
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  return async function handle(request: Request) {
    const uid = await dependencies.identify(request);
    if (!uid) {
      return respond({ error: "Sign in to access encrypted Projects." }, 401);
    }
    try {
      if (request.method === "GET") {
        return respond(await dependencies.store.read(uid));
      }
      // Bound the stream before JSON parsing; content-length alone is untrusted.
      const reader = request.body?.getReader();
      if (!reader) {
        return respond({ error: "Missing request body." }, 400);
      }
      const chunks: Uint8Array[] = [];
      let size = 0;
      while (true) {
        const { value, done } = await reader.read();
        if (done) {
          break;
        }
        size += value.byteLength;
        if (size > 720_000) {
          await reader.cancel();
          return respond({ error: "Encrypted record is too large." }, 413);
        }
        chunks.push(value);
      }
      const bytes = new Uint8Array(size);
      let offset = 0;
      for (const chunk of chunks) {
        bytes.set(chunk, offset);
        offset += chunk.byteLength;
      }
      let body: unknown;
      try {
        body = JSON.parse(new TextDecoder().decode(bytes));
      } catch {
        return respond({ error: "Invalid encrypted record." }, 400);
      }
      if (request.method === "POST") {
        const parsed = encryptedVaultSchema.safeParse(body);
        if (!parsed.success) {
          return respond({ error: "Invalid encrypted key check." }, 400);
        }
        await dependencies.store.initialize(uid, parsed.data);
        return respond({ vault: parsed.data }, 201);
      }
      if (request.method === "PUT") {
        const parsed = encryptedProjectRecordSchema.safeParse(body);
        if (!parsed.success) {
          return respond(
            { error: "Only encrypted Project records are accepted." },
            400,
          );
        }
        await dependencies.store.save(uid, parsed.data);
        return respond({ saved: true });
      }
      if (request.method === "DELETE") {
        const parsed = encryptedProjectDeleteSchema.safeParse(body);
        if (!parsed.success) {
          return respond({ error: "Invalid encrypted Project deletion." }, 400);
        }
        await dependencies.store.remove(uid, parsed.data);
        return respond({ deleted: true });
      }
      return respond({ error: "Method not allowed." }, 405);
    } catch (error) {
      if (error instanceof EncryptedSyncConflict) {
        return respond(
          {
            error:
              "Encrypted Projects changed on another device. Reload before saving.",
          },
          409,
        );
      }
      // Never log request content, ciphertext, key material, or exception payloads.
      return respond(
        {
          error:
            "Encrypted sync is unavailable. Your changes have not been saved.",
        },
        503,
      );
    }
  };
}
