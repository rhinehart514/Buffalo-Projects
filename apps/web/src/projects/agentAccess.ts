import "server-only";
import type { Firestore } from "firebase-admin/firestore";
import { z } from "zod";

import { adminDb } from "@/services/firebaseAdmin";

const githubUsernameSchema = z.object({
  githubUsername: z.string().trim().min(1).max(100),
});

/**
 * v1 is limited to an allowlist in PROJECT_MODEL_BUILDER_IDS. Entries are
 * builder uids or "github:<login>", matched against the GitHub account the
 * builder connected. Unset means nobody.
 */
export async function projectModelEnabledFor(
  builderId: string,
  database: Firestore = adminDb,
): Promise<boolean> {
  const entries = (process.env["PROJECT_MODEL_BUILDER_IDS"] ?? "")
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);
  if (entries.includes(builderId)) {
    return true;
  }
  const logins = entries
    .filter((entry) => entry.toLowerCase().startsWith("github:"))
    .map((entry) => entry.slice("github:".length).toLowerCase());
  if (logins.length === 0) {
    return false;
  }
  const builder = await database.collection("builders").doc(builderId).get();
  const parsed = githubUsernameSchema.safeParse(builder.data());
  return (
    parsed.success && logins.includes(parsed.data.githubUsername.toLowerCase())
  );
}
