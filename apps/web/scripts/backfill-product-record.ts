/**
 * backfill-product-record.ts
 *
 * Creates (or updates, idempotently) Buffalo Projects' OWN builder record —
 * /b/buffalo-projects — in production: the builder doc, the product project,
 * and one published milestone per real public push. The landing page's
 * "Shipped in public" strip reads from this record, so running this script
 * is a deploy prerequisite for the velocity strip to show anything.
 *
 * Every milestone here must be a push that actually shipped, with a real
 * destination URL. Never add an entry ahead of shipping. Future pushes
 * should be logged through the MCP/API write path, not this script — this
 * exists only to backfill history that predates the record.
 *
 * Usage:
 *   npx tsx scripts/backfill-product-record.ts --dry-run   # show writes
 *   npx tsx scripts/backfill-product-record.ts             # apply
 *
 * Requires FIREBASE_SERVICE_ACCOUNT_BASE64 env var (same as set-privacy.ts).
 */

import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

const DRY_RUN = process.argv.includes("--dry-run");

const BUILDER_UID = "buffalo-projects-product";
const HANDLE = "buffalo-projects";
const PROJECT_ID = "buffalo-projects-web";

// One entry per REAL public push: a thing that shipped, when it shipped,
// and where it lives. sourceRef is the idempotency key — reruns update in
// place, never duplicate.
const PUSHES = [
  {
    sourceRef: "push:2026-05-31-events-map",
    shipped: "The Buffalo events map",
    evidenceLinks: ["https://buffaloprojects.com/events"],
    shippedAt: new Date("2026-05-31T00:00:00-04:00"),
  },
];

function initFirebase() {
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

async function run() {
  const db = initFirebase();
  const builderRef = db.collection("builders").doc(BUILDER_UID);
  const now = new Date();

  // Refuse to hijack the handle if a DIFFERENT builder already owns it.
  const handleSnap = await db
    .collection("builders")
    .where("handle", "==", HANDLE)
    .limit(1)
    .get();
  const existingOwner = handleSnap.docs[0]?.id;
  if (existingOwner && existingOwner !== BUILDER_UID) {
    throw new Error(
      `Handle "${HANDLE}" is already owned by builder ${existingOwner} — resolve manually.`,
    );
  }

  const builderDoc = {
    uid: BUILDER_UID,
    name: "Buffalo Projects",
    handle: HANDLE,
    oneLiner:
      "The record that shows what you shipped in Buffalo — and fills itself as you build, so the work elevates you into the community.",
    tags: ["product"],
    privacy: "public",
    role: "builder",
    mode: "solo",
    currentWeek: 1,
    showInDirectory: false,
    logVisible: true,
    onboardingCompleted: true,
    defaultProjectId: PROJECT_ID,
    createdAt: new Date("2026-05-01T12:00:00-04:00"),
    lastActiveAt: now,
  };

  const projectDoc = {
    id: PROJECT_ID,
    title: "Buffalo Projects",
    description:
      "Public builder pages with receipts: projects, work entries, sources, vouches, a JSON twin per builder, and MCP/CLI write paths.",
    privacy: "public",
    projectUrl: "https://buffaloprojects.com",
    primarySkills: ["typescript", "firebase", "mcp"],
    builderId: BUILDER_UID,
    order: 0,
    collaborators: [],
    collaboratorIds: [],
    openRoles: [],
    pageConfig: {
      showMetrics: true,
      showActivity: true,
      showCanvas: false,
      featuredMilestoneIds: [],
    },
    createdAt: new Date("2026-05-01T12:00:00-04:00"),
    lastActiveAt: now,
  };

  console.log(
    `${DRY_RUN ? "[dry-run] " : ""}builder ${BUILDER_UID} (${HANDLE})`,
  );
  console.log(`${DRY_RUN ? "[dry-run] " : ""}project ${PROJECT_ID}`);
  for (const push of PUSHES) {
    console.log(
      `${DRY_RUN ? "[dry-run] " : ""}push "${push.shipped}" → ${push.evidenceLinks[0]} (${push.shippedAt.toISOString()})`,
    );
  }
  if (DRY_RUN) {
    return;
  }

  await builderRef.set(builderDoc, { merge: true });
  await builderRef
    .collection("projects")
    .doc(PROJECT_ID)
    .set(projectDoc, { merge: true });

  for (const push of PUSHES) {
    // sourceRef-keyed doc id keeps reruns idempotent. Post storage convergence
    // (WORK-SPEC §2.1) a milestone IS a public work entry carrying a narrative
    // — written to the workEntries collection, not a separate milestones one.
    const docId = `we-${push.sourceRef.replace(/[^a-zA-Z0-9_-]/g, "-")}`;
    await builderRef
      .collection("workEntries")
      .doc(docId)
      .set(
        {
          builderId: BUILDER_UID,
          projectId: PROJECT_ID,
          source: "manual",
          title: push.shipped,
          visibility: "public",
          dateKey: push.shippedAt.toISOString().slice(0, 10),
          narrative: { shipped: push.shipped, learned: "", next: "" },
          evidenceLinks: push.evidenceLinks,
          sourceRef: push.sourceRef,
          occurredAt: push.shippedAt,
          createdAt: push.shippedAt,
        },
        { merge: true },
      );
  }

  console.log(
    `Done. ${PUSHES.length} push(es) on /b/${HANDLE}. The landing strip picks it up within its 300s revalidate window.`,
  );
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
