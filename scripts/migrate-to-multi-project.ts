/**
 * migrate-to-multi-project.ts
 *
 * Idempotent migration: flat builder fields → projects subcollection
 *
 * For each builder:
 * 1. Skip if projects subcollection already has documents
 * 2. Create a project doc from flat fields (projectTitle, projectDescription, etc.)
 * 3. Set privacy based on profilePublic flag
 * 4. Set defaultProjectId on builder doc
 * 5. Do NOT delete deprecated flat fields (backward compat)
 *
 * Usage:
 *   npx tsx scripts/migrate-to-multi-project.ts [--dry-run]
 *
 * Requires FIREBASE_SERVICE_ACCOUNT_BASE64 env var.
 */

import { cert, getApps, initializeApp } from "firebase-admin/app";
import { FieldValue, getFirestore } from "firebase-admin/firestore";

const DRY_RUN = process.argv.includes("--dry-run");

function initFirebase() {
  if (getApps().length > 0) return getFirestore();

  const base64 = process.env["FIREBASE_SERVICE_ACCOUNT_BASE64"];
  if (!base64) {
    throw new Error("FIREBASE_SERVICE_ACCOUNT_BASE64 env var is required");
  }

  const serviceAccount = JSON.parse(
    Buffer.from(base64, "base64").toString("utf-8"),
  );

  initializeApp({
    credential: cert(serviceAccount),
  });

  return getFirestore();
}

async function migrate() {
  const db = initFirebase();
  const buildersSnap = await db.collection("builders").get();

  console.log(`Found ${buildersSnap.size} builders`);
  if (DRY_RUN) console.log("DRY RUN — no writes will be made\n");

  let migrated = 0;
  let skipped = 0;
  let errors = 0;

  for (const builderDoc of buildersSnap.docs) {
    const uid = builderDoc.id;
    const data = builderDoc.data();
    const name = data["name"] ?? "Unknown";

    try {
      // Check if projects subcollection already exists
      const existingProjects = await db
        .collection("builders")
        .doc(uid)
        .collection("projects")
        .limit(1)
        .get();

      if (!existingProjects.empty) {
        console.log(`  SKIP  ${name} (${uid}) — already has projects`);
        skipped++;
        continue;
      }

      // Build project data from flat fields
      const projectTitle = (data["projectTitle"] as string) || "My Project";
      const projectDescription = (data["projectDescription"] as string) || "";
      const handle = (data["handle"] as string) ?? "";

      // Only whitelisted handles get public — everyone else starts private
      const PUBLIC_HANDLES = ["jacob-rhinehart"];
      const privacy = PUBLIC_HANDLES.includes(handle) ? "public" : "private";

      const projectData = {
        title: projectTitle,
        description: projectDescription,
        privacy,
        workspaceCode: data["workspaceCode"] ?? null,
        projectUrl: data["projectUrl"] ?? null,
        githubRepoUrl: data["githubRepoUrl"] ?? null,
        projectUrlStatus: data["projectUrlStatus"] ?? null,
        coverImageUrl: data["projectScreenshotUrl"] ?? null,
        metricLabel: data["metricLabel"] ?? null,
        metricValue: data["metricValue"] ?? null,
        order: 0,
        createdAt: data["createdAt"] ?? FieldValue.serverTimestamp(),
        lastActiveAt: data["lastActiveAt"] ?? FieldValue.serverTimestamp(),
      };

      if (DRY_RUN) {
        console.log(
          `  WOULD ${name} (${uid}) — create project "${projectTitle}" [${privacy}]`,
        );
        migrated++;
        continue;
      }

      // Create project in subcollection
      const projectRef = db
        .collection("builders")
        .doc(uid)
        .collection("projects")
        .doc();

      await projectRef.set(projectData);

      // Update builder with new fields — sync profilePublic with privacy
      await db
        .collection("builders")
        .doc(uid)
        .update({
          defaultProjectId: projectRef.id,
          privacy,
          profilePublic: privacy === "public",
          lastActiveAt: FieldValue.serverTimestamp(),
        });

      console.log(
        `  OK    ${name} (${uid}) → project ${projectRef.id} [${privacy}]`,
      );
      migrated++;
    } catch (err) {
      console.error(`  ERROR ${name} (${uid}):`, err);
      errors++;
    }
  }

  console.log(
    `\nDone. Migrated: ${migrated}, Skipped: ${skipped}, Errors: ${errors}`,
  );

  if (DRY_RUN) {
    console.log(
      "\nThis was a dry run. Run without --dry-run to apply changes.",
    );
  }
}

migrate().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
