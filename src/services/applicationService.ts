// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// BUFFALO PROJECTS — APPLICATION SERVICE
// Firestore CRUD for applications collection
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { FieldValue } from "firebase-admin/firestore";

import { adminDb } from "@/services/firebaseAdmin";
import type { Application } from "@/types/accelerator";

// ── CRUD ────────────────────────────────────────────────────────────

export async function listApplications(
  status?: "pending" | "accepted" | "rejected",
): Promise<Application[]> {
  let q;
  if (status) {
    q = adminDb
      .collection("applications")
      .where("status", "==", status)
      .orderBy("createdAt", "desc");
  } else {
    q = adminDb.collection("applications").orderBy("createdAt", "desc");
  }
  const snap = await q.get();
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Application);
}

export async function updateApplicationStatus(
  id: string,
  status: "accepted" | "rejected",
  reviewedBy: string,
  podId?: string,
): Promise<void> {
  await adminDb
    .collection("applications")
    .doc(id)
    .update({
      status,
      reviewedBy,
      reviewedAt: FieldValue.serverTimestamp(),
      ...(podId ? { podId } : {}),
    });
}
