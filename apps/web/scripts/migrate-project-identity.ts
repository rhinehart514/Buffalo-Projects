/**
 * Ties every Grid entry to its Work Project and points each Exchange that
 * named a Grid entry ("owner/repo", "link/slug") at that Work Project instead.
 *
 *   pnpm --filter @buffalo/web project-identity:migrate
 *   pnpm --filter @buffalo/web project-identity:migrate -- --apply --project-id=<firebase project id>
 *
 * A dry run by default: it prints what it would do and writes nothing. Apply
 * needs the Firebase project id the credentials belong to, spelled out. Safe to
 * run twice. Entries with no Work Project get a private one named by the
 * entry; Exchanges whose entry is gone are listed and left alone.
 *
 * Afterwards, delete the TRANSITION fallback in exchanges/sharedProject.ts.
 */
import { listExchanges, retargetProject } from "../src/exchanges/store";
import { migrateProjectIdentity } from "../src/projectImport/identityMigration";
import { readImportState, tieWorkProject } from "../src/projectImport/store";
import { getProjects, projectDocument } from "../src/projects/repository";
import { createOrReadReservedProject } from "../src/projects/service";
import { adminDb } from "../src/services/firebaseAdmin";

const apply = process.argv.includes("--apply");
const asked = process.argv
  .find((argument) => argument.startsWith("--project-id="))
  ?.slice("--project-id=".length)
  .trim();

function configuredFirebaseProjectId(): string {
  const fromEnvironment =
    process.env["GOOGLE_CLOUD_PROJECT"] ??
    process.env["GCLOUD_PROJECT"] ??
    process.env["NEXT_PUBLIC_FIREBASE_PROJECT_ID"];
  return fromEnvironment?.trim() ?? "";
}

if (apply && (!asked || asked !== configuredFirebaseProjectId())) {
  throw new Error(
    "Apply requires --project-id=<configured Firebase project id> and an exact match",
  );
}

const states = await adminDb.collectionGroup("projectImport").get();
const owners = states.docs
  .filter((doc) => doc.id === "state")
  .flatMap((doc) => (doc.ref.parent.parent ? [doc.ref.parent.parent.id] : []));

const reports = [];
for (const uid of owners) {
  reports.push(
    await migrateProjectIdentity(uid, apply, {
      readState: (owner) => readImportState(owner),
      listProjects: getProjects,
      readProject: async (owner, id) =>
        (await projectDocument(owner, id).get()).exists ? { id } : null,
      createProject: createOrReadReservedProject,
      tie: (owner, gridId, id) => tieWorkProject(owner, gridId, id),
      exchangeProjects: async (owner) =>
        (await listExchanges(owner)).flatMap((exchange) =>
          exchange.about?.projectId
            ? [{ id: exchange.id, projectId: exchange.about.projectId }]
            : [],
        ),
      retarget: (owner, id, projectId) => retargetProject(owner, id, projectId),
    }),
  );
}

console.log(
  JSON.stringify(
    {
      mode: apply ? "apply" : "dry-run",
      builders: reports.length,
      entries: reports.flatMap((report) => report.entries).length,
      exchangesPointed: reports.flatMap((report) => report.exchanges).length,
      unresolved: reports.flatMap((report) => report.unresolved).length,
      reports,
    },
    null,
    2,
  ),
);
