import "server-only";

import type { Firestore } from "firebase-admin/firestore";
import { z } from "zod";

import { cycleRecordSchema } from "@/buildCycles/contracts";
import { exhibitRecordSchema } from "@/exhibits/contracts";
import { askRecordSchema, responseRecordSchema } from "@/projectAsks/contracts";
import { responseForParticipant } from "@/projectAsks/responseProjection";
import { adminDb } from "@/services/firebaseAdmin";
import { productionRecordSchema } from "@/weeklyProduction/contracts";

/** Account deletion removes private exchanges when either participant deletes their account. */
export const BUILDING_ACCOUNT_LINKS = [
  { collection: "weeklyProductionOutputs", fields: ["ownerId"] },
  { collection: "rollingBuildCycles", fields: ["ownerId"] },
  { collection: "projectAskPublications", fields: ["ownerId"] },
  { collection: "projectExhibits", fields: ["ownerId"] },
  { collection: "projectAskResponses", fields: ["ownerId", "recipientId"] },
] as const;

export const buildExportSectionSchema = z.enum(["outputs", "cycles", "asks", "exhibits", "sent", "received"]);
export type BuildExportSection = z.infer<typeof buildExportSectionSchema>;

const exportSources = {
  outputs: { collection: "weeklyProductionOutputs", field: "ownerId" },
  cycles: { collection: "rollingBuildCycles", field: "ownerId" },
  asks: { collection: "projectAskPublications", field: "ownerId" },
  exhibits: { collection: "projectExhibits", field: "ownerId" },
  sent: { collection: "projectAskResponses", field: "ownerId" },
  received: { collection: "projectAskResponses", field: "recipientId" },
} as const;

const exportRecordSchema = z.union([
  productionRecordSchema, cycleRecordSchema, askRecordSchema, exhibitRecordSchema, responseRecordSchema,
]);

export async function readBuildExport(
  actorId: string,
  section: BuildExportSection,
  cursor: string | null,
  database: Firestore = adminDb,
) {
  const source = exportSources[section];
  let query = database.collection(source.collection).where(source.field, "==", actorId).orderBy("__name__").limit(51);
  if (cursor) {
    query = query.startAfter(cursor);
  }
  const snapshot = await query.get();
  const page = snapshot.docs.slice(0, 50);
  const records = page.flatMap((document) => {
    if (section === "sent" || section === "received") {
      const response = responseRecordSchema.parse(document.data());
      if (response.id !== document.id || (section === "sent" ? response.ownerId : response.recipientId) !== actorId) {
        throw new Error("Export ownership mismatch");
      }
      return section === "received" && response.status === "withdrawn" ? [] : [responseForParticipant(response)];
    }
    const record = exportRecordSchema.parse(document.data());
    if (record.id !== document.id || record.ownerId !== actorId) {
      throw new Error("Export ownership mismatch");
    }
    return [record];
  });
  return {
    schemaVersion: 1,
    section,
    records,
    nextCursor: snapshot.docs.length > 50 ? page.at(-1)?.id ?? null : null,
    exportedAt: new Date().toISOString(),
    scope: "Your build-program records and private exchanges only. Original Projects and WorkEntries remain in their existing owner-controlled system.",
  };
}
