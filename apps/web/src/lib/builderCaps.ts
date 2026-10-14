import type { Firestore } from "firebase-admin/firestore";

/**
 * Lifetime ceilings on what one Builder can create. Far above any real
 * portfolio; they exist so a script with a valid session or API key cannot
 * grow storage and page builds without bound.
 */
export const MAX_PROJECTS_PER_BUILDER = 200;
export const MAX_WORK_ENTRIES_PER_BUILDER = 5_000;

export class BuilderCapError extends Error {
  constructor(
    readonly resource: "projects" | "work entries",
    readonly cap: number,
  ) {
    super(
      `You've reached the limit of ${cap.toLocaleString("en-US")} ${resource}. Delete some before adding more, or contact Buffalo Projects to raise it.`,
    );
    this.name = "BuilderCapError";
  }
}

export function builderCapResponse(error: BuilderCapError): Response {
  return Response.json(
    { error: error.message, code: "BUILDER_CAP_REACHED", cap: error.cap },
    { status: 409 },
  );
}

/** Throws BuilderCapError once the Builder holds the maximum work entries. */
export async function assertWorkEntryCapacity(
  builderId: string,
  database?: Firestore,
): Promise<void> {
  const db = database ?? (await import("@/services/firebaseAdmin")).adminDb;
  const snapshot = await db
    .collection("builders")
    .doc(builderId)
    .collection("workEntries")
    .count()
    .get();
  if (snapshot.data().count >= MAX_WORK_ENTRIES_PER_BUILDER) {
    throw new BuilderCapError("work entries", MAX_WORK_ENTRIES_PER_BUILDER);
  }
}
