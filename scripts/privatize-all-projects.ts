/**
 * Migration Script: Privatize All Projects
 *
 * Jan 2026 Pivot - Educator Workspace
 *
 * This script:
 * 1. Finds all public projects in Firestore
 * 2. Sets isPublic = false for all
 * 3. Archives public-related fields (publishedAt, slug, publishTrack)
 * 4. Adds metadata for tracking the migration
 *
 * Usage:
 *   npx ts-node scripts/privatize-all-projects.ts [--dry-run]
 *
 * Options:
 *   --dry-run  Preview changes without applying them
 *
 * IMPORTANT: Backup your Firestore data before running this script!
 */

import { initializeApp, cert, type ServiceAccount } from "firebase-admin/app";
import { getFirestore, FieldValue } from "firebase-admin/firestore";
import * as path from "path";
import * as fs from "fs";

// Parse command line arguments
const args = process.argv.slice(2);
const isDryRun = args.includes("--dry-run");

// Initialize Firebase Admin
function initializeFirebase() {
  // Try to load service account from environment or file
  const serviceAccountPath =
    process.env["GOOGLE_APPLICATION_CREDENTIALS"] ||
    path.join(process.cwd(), "service-account.json");

  if (fs.existsSync(serviceAccountPath)) {
    const serviceAccount = JSON.parse(
      fs.readFileSync(serviceAccountPath, "utf-8"),
    ) as ServiceAccount;

    initializeApp({
      credential: cert(serviceAccount),
    });
  } else {
    // Try default credentials (for Cloud Run, GCE, etc.)
    console.log("No service account file found, using default credentials");
    initializeApp();
  }

  return getFirestore();
}

interface MigrationResult {
  totalPublicProjects: number;
  migratedCount: number;
  errors: Array<{ code: string; error: string }>;
}

async function privatizeAllProjects(): Promise<MigrationResult> {
  const db = initializeFirebase();
  const result: MigrationResult = {
    totalPublicProjects: 0,
    migratedCount: 0,
    errors: [],
  };

  console.log("\n===========================================");
  console.log("Buffalo Projects - Privatize All Projects");
  console.log("===========================================");
  console.log(
    `Mode: ${isDryRun ? "DRY RUN (no changes will be made)" : "LIVE"}`,
  );
  console.log("");

  // Step 1: Find all public projects
  console.log("Step 1: Finding all public projects...");
  const publicProjectsQuery = db
    .collection("workspaces")
    .where("isPublic", "==", true);

  const publicProjects = await publicProjectsQuery.get();
  result.totalPublicProjects = publicProjects.size;

  console.log(`Found ${result.totalPublicProjects} public projects`);

  if (result.totalPublicProjects === 0) {
    console.log("\nNo public projects to migrate. Done!");
    return result;
  }

  // Step 2: Process each project
  console.log("\nStep 2: Processing projects...\n");

  const BATCH_SIZE = 500; // Firestore batch limit
  let batch = db.batch();
  let batchCount = 0;

  for (const doc of publicProjects.docs) {
    const data = doc.data();
    const code = doc.id;

    console.log(
      `  Processing: ${code} - "${data["projectName"] || "Untitled"}"`,
    );

    if (!isDryRun) {
      const updateData = {
        // Core change: Make private
        isPublic: false,

        // Archive public-related fields
        _archivedPublicData: {
          wasPublic: true,
          publishedAt: data["publishedAt"] || null,
          slug: data["slug"] || null,
          publishTrack: data["publishTrack"] || null,
          archivedAt: new Date().toISOString(),
        },

        // Remove public fields (set to null to delete)
        publishedAt: FieldValue.delete(),
        slug: FieldValue.delete(),
        publishTrack: FieldValue.delete(),

        // Migration metadata
        _migrationInfo: {
          migratedBy: "privatize-all-projects.ts",
          migratedAt: new Date().toISOString(),
          reason: "Jan 2026 Educator Workspace Pivot",
        },

        // Update timestamp
        lastModified: FieldValue.serverTimestamp(),
      };

      batch.update(doc.ref, updateData);
      batchCount++;

      // Commit batch when it reaches the limit
      if (batchCount >= BATCH_SIZE) {
        console.log(`  Committing batch of ${batchCount} updates...`);
        try {
          await batch.commit();
          result.migratedCount += batchCount;
        } catch (error) {
          console.error(`  Error committing batch:`, error);
          result.errors.push({
            code: "batch",
            error: String(error),
          });
        }
        batch = db.batch();
        batchCount = 0;
      }
    } else {
      result.migratedCount++;
    }
  }

  // Commit remaining batch
  if (!isDryRun && batchCount > 0) {
    console.log(`  Committing final batch of ${batchCount} updates...`);
    try {
      await batch.commit();
      result.migratedCount += batchCount;
    } catch (error) {
      console.error(`  Error committing final batch:`, error);
      result.errors.push({
        code: "final-batch",
        error: String(error),
      });
    }
  }

  // Step 3: Summary
  console.log("\n===========================================");
  console.log("Migration Summary");
  console.log("===========================================");
  console.log(`Total public projects found: ${result.totalPublicProjects}`);
  console.log(
    `Projects ${isDryRun ? "that would be" : ""} migrated: ${result.migratedCount}`,
  );
  console.log(`Errors: ${result.errors.length}`);

  if (result.errors.length > 0) {
    console.log("\nErrors encountered:");
    result.errors.forEach((e) => {
      console.log(`  - ${e.code}: ${e.error}`);
    });
  }

  if (isDryRun) {
    console.log("\n*** DRY RUN - No changes were made ***");
    console.log("Run without --dry-run to apply changes.");
  } else {
    console.log("\n*** Migration complete ***");
  }

  return result;
}

// Run the migration
privatizeAllProjects()
  .then((result) => {
    process.exit(result.errors.length > 0 ? 1 : 0);
  })
  .catch((error) => {
    console.error("Migration failed:", error);
    process.exit(1);
  });
