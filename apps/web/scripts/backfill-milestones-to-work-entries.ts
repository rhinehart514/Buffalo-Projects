/**
 * backfill-milestones-to-work-entries.ts
 *
 * One-time migration for the storage convergence (WORK-SPEC §2.1): folds the
 * legacy `builders/{uid}/milestones` subcollections and the top-level
 * `submissions` collection into `builders/{uid}/workEntries` as
 * milestone-grade work entries (entries carrying a `narrative`).
 *
 * Idempotent: each source doc maps to a deterministic work-entry id, written
 * with merge, so reruns update in place and never duplicate. Non-destructive:
 * it does NOT delete the originals — once verified, the milestone collection
 * is retired separately (rules/index removal in the retire step).
 *
 * As of 2026-06-11 production holds zero real builder data (the dogfood gate is
 * closed), so this has nothing to migrate there yet — it exists so the
 * migration is correct and re-runnable the moment any milestone data appears.
 *
 * Usage:
 *   npx tsx scripts/backfill-milestones-to-work-entries.ts --dry-run
 *   npx tsx scripts/backfill-milestones-to-work-entries.ts
 *
 * Requires FIREBASE_SERVICE_ACCOUNT_BASE64 (same as the other backfill scripts).
 */

import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";

const DRY_RUN = process.argv.includes("--dry-run");

function initFirebase(): Firestore {
  if (getApps().length > 0) {
    return getFirestore();
  }
  const base64 = process.env["FIREBASE_SERVICE_ACCOUNT_BASE64"];
  if (!base64) {
    throw new Error("FIREBASE_SERVICE_ACCOUNT_BASE64 env var is required");
  }
  const serviceAccount = JSON.parse(
    Buffer.from(base64, "base64").toString("utf-8"),
  ) as Parameters<typeof cert>[0];
  initializeApp({ credential: cert(serviceAccount) });
  return getFirestore();
}

function toDate(value: unknown): Date {
  if (value instanceof Date) {
    return value;
  }
  if (value && typeof value === "object" && "toDate" in value) {
    return (value as { toDate: () => Date }).toDate();
  }
  return new Date();
}

function dateKey(d: Date): string {
  return d.toISOString().slice(0, 10);
}

// Milestone.source ("manual" | "github" | "agent-draft") → work-entry source.
function mapSource(source: unknown): string {
  if (source === "github") {
    return "github_commit";
  }
  if (source === "agent-draft") {
    return "agent";
  }
  return "manual";
}

// Build the converged work-entry doc from a milestone-shaped record. Only
// published/visible content should reach here; the visibility decision is made
// by the caller (milestones use publishedAt, submissions are always public).
function workEntryFromMilestone(
  raw: Record<string, unknown>,
  builderId: string,
  visibility: "public" | "private",
): Record<string, unknown> {
  const occurredAt = toDate(raw["publishedAt"] ?? raw["createdAt"]);
  const doc: Record<string, unknown> = {
    builderId,
    source: mapSource(raw["source"]),
    title: (raw["shipped"] as string) ?? "Update",
    visibility,
    dateKey: dateKey(occurredAt),
    narrative: {
      shipped: (raw["shipped"] as string) ?? "",
      learned: (raw["learned"] as string) ?? "",
      next: (raw["next"] as string) ?? "",
    },
    occurredAt,
    createdAt: toDate(raw["createdAt"]),
  };
  if (raw["projectId"]) {
    doc["projectId"] = raw["projectId"];
  }
  const evidence = raw["evidenceLinks"] as string[] | undefined;
  if (evidence?.length) {
    doc["evidenceLinks"] = evidence;
  }
  const photos = (raw["photoUrls"] ?? raw["photos"]) as string[] | undefined;
  if (photos?.length) {
    doc["photoUrls"] = photos;
  }
  if (raw["metric"]) {
    doc["metric"] = raw["metric"];
  }
  if (raw["sourceRef"]) {
    doc["sourceRef"] = raw["sourceRef"];
  }
  if (raw["agentDrafted"]) {
    doc["agentDrafted"] = raw["agentDrafted"];
  }
  return doc;
}

async function run() {
  const db = initFirebase();
  let migrated = 0;
  let skipped = 0;

  // 1. Per-builder milestone subcollections.
  const builders = await db.collection("builders").get();
  for (const builderDoc of builders.docs) {
    const builderId = builderDoc.id;
    const milestones = await builderDoc.ref.collection("milestones").get();
    for (const ms of milestones.docs) {
      const raw = ms.data();
      // Only published milestones were ever public; drafts stay private.
      const visibility = raw["publishedAt"] ? "public" : "private";
      const targetId = `we-ms-${ms.id}`;
      const entry = workEntryFromMilestone(raw, builderId, visibility);
      console.log(
        `${DRY_RUN ? "[dry-run] " : ""}${builderId}/milestones/${ms.id} → workEntries/${targetId} (${visibility})`,
      );
      if (!DRY_RUN) {
        await builderDoc.ref
          .collection("workEntries")
          .doc(targetId)
          .set(entry, { merge: true });
      }
      migrated += 1;
    }
  }

  // 2. Legacy top-level `submissions` (the defunct cohort model). These were
  // always rendered publicly; map them onto the owning builder.
  const submissions = await db.collection("submissions").get();
  for (const sub of submissions.docs) {
    const raw = sub.data();
    const builderId = raw["builderId"] as string | undefined;
    if (!builderId) {
      skipped += 1;
      continue;
    }
    const targetId = `we-sub-${sub.id}`;
    const entry = workEntryFromMilestone(raw, builderId, "public");
    console.log(
      `${DRY_RUN ? "[dry-run] " : ""}submissions/${sub.id} → builders/${builderId}/workEntries/${targetId}`,
    );
    if (!DRY_RUN) {
      await db
        .collection("builders")
        .doc(builderId)
        .collection("workEntries")
        .doc(targetId)
        .set(entry, { merge: true });
    }
    migrated += 1;
  }

  console.log(
    `Done. ${migrated} migrated, ${skipped} skipped${DRY_RUN ? " (dry run — no writes)" : ""}.`,
  );
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
