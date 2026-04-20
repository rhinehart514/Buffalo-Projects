import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";

import { isAuthorizedCron } from "@/lib/cronAuth";
import { adminDb } from "@/services/firebaseAdmin";
import {
  PerHostLimiter,
  checkUrl,
  registrableDomain,
} from "@/services/urlHealthService";
import { logger } from "@/utils/logger";

const MAX_CHECKS_PER_RUN = 250;

/**
 * POST /api/cron/url-health
 * Walks Projects + published Milestones, checks every URL, updates status.
 */
export async function POST(request: Request) {
  if (!isAuthorizedCron(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const deadlineMs = Date.now() + 50_000;
  const limiter = new PerHostLimiter(5000);

  const targets: Array<{
    url: string;
    kind: "project" | "milestone-link";
    builderId: string;
    projectId?: string;
    milestoneId?: string;
  }> = [];

  // Project URLs
  const projectsSnap = await adminDb
    .collectionGroup("projects")
    .where("projectUrl", "!=", null)
    .limit(MAX_CHECKS_PER_RUN)
    .get()
    .catch(() => null);
  if (projectsSnap) {
    for (const doc of projectsSnap.docs) {
      const data = doc.data() as Record<string, unknown>;
      const url = data["projectUrl"] as string | undefined;
      if (!url) {
        continue;
      }
      const parentPath = doc.ref.parent.parent?.path;
      const builderId = parentPath?.split("/")[1] ?? "";
      if (!builderId) {
        continue;
      }
      targets.push({
        url,
        kind: "project",
        builderId,
        projectId: doc.id,
      });
    }
  }

  // Milestone evidence links (published only)
  const milestonesSnap = await adminDb
    .collectionGroup("milestones")
    .where("publishedAt", "!=", null)
    .limit(MAX_CHECKS_PER_RUN)
    .get()
    .catch(() => null);
  if (milestonesSnap) {
    for (const doc of milestonesSnap.docs) {
      const data = doc.data() as Record<string, unknown>;
      const links = (data["evidenceLinks"] as string[] | undefined) ?? [];
      const builderId =
        (data["builderId"] as string | undefined) ??
        doc.ref.parent.parent?.id ??
        "";
      if (!builderId) {
        continue;
      }
      for (const url of links) {
        if (!url) {
          continue;
        }
        targets.push({
          url,
          kind: "milestone-link",
          builderId,
          milestoneId: doc.id,
        });
      }
    }
  }

  const checked: Array<{
    url: string;
    status: string;
    httpStatus?: number;
  }> = [];

  for (const t of targets.slice(0, MAX_CHECKS_PER_RUN)) {
    if (Date.now() > deadlineMs) {
      break;
    }
    await limiter.waitFor(registrableDomain(t.url));
    const res = await checkUrl(t.url);
    checked.push({
      url: t.url,
      status: res.status,
      ...(res.httpStatus !== undefined ? { httpStatus: res.httpStatus } : {}),
    });

    try {
      if (t.kind === "project" && t.projectId) {
        await adminDb
          .collection("builders")
          .doc(t.builderId)
          .collection("projects")
          .doc(t.projectId)
          .set(
            {
              projectUrlStatus: res.status,
              projectUrlLastChecked: FieldValue.serverTimestamp(),
            },
            { merge: true },
          );
      } else if (t.kind === "milestone-link" && t.milestoneId) {
        if (res.status === "down") {
          await adminDb
            .collection("builders")
            .doc(t.builderId)
            .collection("milestones")
            .doc(t.milestoneId)
            .set(
              {
                verifierFlags: FieldValue.arrayUnion("url-unreachable"),
              },
              { merge: true },
            );
        }
      }
    } catch (err) {
      logger.warn("url-health write failed", err);
    }
  }

  return NextResponse.json({
    ok: true,
    scanned: targets.length,
    checked: checked.length,
    down: checked.filter((c) => c.status === "down").length,
  });
}

export const GET = POST;
