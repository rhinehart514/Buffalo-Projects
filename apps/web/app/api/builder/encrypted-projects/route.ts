import { verifyBuilderSubject } from "@/lib/http/networkAuth";
import { encryptedProjectStore } from "@/projects/encryption/store";
import { encryptedSyncHandlers } from "@/projects/encryption/sync";

export const runtime = "nodejs";
const handle = encryptedSyncHandlers({
  identify: async (request) =>
    (await verifyBuilderSubject(request, { requireBuilder: true }))?.uid ??
    null,
  store: encryptedProjectStore,
});

export const GET = handle;
export const POST = handle;
export const PUT = handle;
export const DELETE = handle;
