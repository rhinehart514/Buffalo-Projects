// Seed the local Firebase emulator with test-fixture projects only.
// Usage: NEXT_PUBLIC_FIREBASE_EMULATOR=1 node scripts/seed-emulator.mjs

import { doc, setDoc } from "firebase/firestore";
import { initializeTestEnvironment } from "@firebase/rules-unit-testing";
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const projectId =
  process.env["FIREBASE_PROJECT_ID"] ||
  process.env["NEXT_PUBLIC_FIREBASE_PROJECT_ID"] ||
  "demo-buffalo";
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const repoRoot = join(__dirname, "../../..");

if (
  process.env["NEXT_PUBLIC_FIREBASE_EMULATOR"] !== "1" &&
  !process.env["FIRESTORE_EMULATOR_HOST"]
) {
  throw new Error(
    "Refusing to seed without the Firebase emulator flag or FIRESTORE_EMULATOR_HOST.",
  );
}

function date(value) {
  return new Date(value);
}

async function main() {
  const [rules, seedText] = await Promise.all([
    readFile(join(repoRoot, "firestore.rules"), "utf8"),
    readFile(join(repoRoot, "seed/projects.json"), "utf8"),
  ]);
  const seed = JSON.parse(seedText);

  const testEnv = await initializeTestEnvironment({
    projectId,
    firestore: { rules },
  });

  try {
    await testEnv.clearFirestore();
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();

      for (const entry of seed.builders) {
        const builder = entry.builder;
        const project = entry.project;
        const now = date(project.lastActiveAt);

        await setDoc(doc(db, "builders", builder.uid), {
          ...builder,
          privacy: "public",
          role: "builder",
          mode: "solo",
          currentWeek: 1,
          showInDirectory: true,
          logVisible: true,
          defaultProjectId: project.id,
          createdAt: date(builder.createdAt),
          lastActiveAt: now,
        });

        await setDoc(doc(db, "builders", builder.uid, "projects", project.id), {
          ...project,
          builderId: builder.uid,
          privacy: "public",
          order: 0,
          collaborators: [],
          collaboratorIds: [],
          openRoles: project.openRoles ?? [],
          pageConfig: {
            showMetrics: true,
            showActivity: true,
            showCanvas: false,
            featuredMilestoneIds: [],
          },
          createdAt: date(project.createdAt),
          lastActiveAt: now,
        });

        await setDoc(
          doc(
            db,
            "builders",
            builder.uid,
            "workEntries",
            `${project.id}-update`,
          ),
          {
            id: `${project.id}-update`,
            builderId: builder.uid,
            projectId: project.id,
            source: "manual",
            title: entry.workEntry.title,
            annotation: entry.workEntry.annotation,
            visibility: "public",
            dateKey: entry.workEntry.occurredAt.slice(0, 10),
            occurredAt: date(entry.workEntry.occurredAt),
            createdAt: date(entry.workEntry.occurredAt),
          },
        );

        await setDoc(doc(db, "vouches", `${project.id}-vouch`), {
          id: `${project.id}-vouch`,
          builderId: builder.uid,
          projectId: project.id,
          token: `${project.id}-seed-token`,
          authorName: entry.vouch.authorName,
          authorRole: entry.vouch.authorRole,
          relationship: entry.vouch.relationship,
          contribution: entry.vouch.contribution,
          outcome: entry.vouch.outcome,
          text: entry.vouch.text,
          createdAt: date(entry.vouch.completedAt),
          completedAt: date(entry.vouch.completedAt),
        });
      }
    });
    // eslint-disable-next-line no-console
    console.log(
      `Seed complete. ${seed.builders.length} builders and projects loaded into ${projectId}.`,
    );
  } finally {
    await testEnv.cleanup();
  }
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error(err);
  process.exit(1);
});
