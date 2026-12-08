import "server-only";

import type { Firestore } from "firebase-admin/firestore";
import { z } from "zod";

import { cycleRecordSchema } from "@/buildCycles/contracts";
import { projectExchangeSchema } from "@/exchanges/projectContracts";
import { responseView } from "@/exchanges/projectCore";
import { exhibitRecordSchema } from "@/exhibits/contracts";
import { adminDb } from "@/services/firebaseAdmin";
import { productionRecordSchema } from "@/weeklyProduction/contracts";

export const buildExportSectionSchema = z.enum([
  "outputs",
  "cycles",
  "asks",
  "exhibits",
  "sent",
  "received",
]);
export type BuildExportSection = z.infer<typeof buildExportSectionSchema>;
const exportSources = {
  outputs: { collection: "weeklyProductionOutputs", field: "ownerId" },
  cycles: { collection: "rollingBuildCycles", field: "ownerId" },
  asks: { collection: "projectAskPublications", field: "ownerId" },
  exhibits: { collection: "projectExhibits", field: "ownerId" },
  sent: { collection: "projectExchanges", field: "responderId" },
  received: { collection: "projectExchanges", field: "ownerId" },
} as const;
export const BUILDING_ACCOUNT_LINKS = [
  ...new Set(Object.values(exportSources).map((source) => source.collection)),
].map((collection) => ({
  collection,
  fields: [
    ...new Set(
      Object.values(exportSources)
        .filter((source) => source.collection === collection)
        .map((source) => source.field),
    ),
  ],
}));
// Asks were cut; the ones already stored still export as they were kept.
const storedAskSchema = z
  .object({ id: z.string(), ownerId: z.string() })
  .passthrough();
const exportRecordSchema = z.union([
  productionRecordSchema,
  cycleRecordSchema,
  exhibitRecordSchema,
]);
type ExportRecord =
  | z.infer<typeof exportRecordSchema>
  | z.infer<typeof storedAskSchema>
  | ReturnType<typeof responseView>;

/** Each bounded page is owner-authorized; absence of a cursor is never presented as a full export. */
export async function readBuildExport(
  actorId: string,
  section: BuildExportSection,
  cursor: string | null,
  database: Firestore = adminDb,
) {
  const source = exportSources[section];
  let query = database
    .collection(source.collection)
    .where(source.field, "==", actorId)
    .orderBy("__name__")
    .limit(51);
  if (cursor) {
    query = query.startAfter(cursor);
  }
  const snapshot = await query.get();
  const page = snapshot.docs.slice(0, 50);
  const records: ExportRecord[] = [];
  for (const document of page) {
    if (section === "sent" || section === "received") {
      const response = projectExchangeSchema.parse(document.data());
      if (
        response.id !== document.id ||
        (section === "sent" ? response.responderId : response.ownerId) !==
          actorId
      ) {
        throw new Error("Export ownership mismatch");
      }
      if (
        section !== "received" ||
        responseView(response).status !== "withdrawn"
      ) {
        records.push(responseView(response));
      }
    } else {
      const record = (
        section === "asks" ? storedAskSchema : exportRecordSchema
      ).parse(document.data());
      if (record.id !== document.id || record.ownerId !== actorId) {
        throw new Error("Export ownership mismatch");
      }
      records.push(record);
    }
  }
  return {
    schemaVersion: 1,
    section,
    records,
    nextCursor: snapshot.docs.length > 50 ? (page.at(-1)?.id ?? null) : null,
    exportedAt: new Date().toISOString(),
    scope:
      "Your build-program records and private exchanges only. Original Projects and WorkEntries remain in their existing owner-controlled system.",
  };
}
