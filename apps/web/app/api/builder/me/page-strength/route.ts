import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import {
  getBuilder,
  getBuilderProjects,
  getVouchesForBuilder,
} from "@/services/domainService";
import { adminDb } from "@/services/firebaseAdmin";
import {
  computeProductJudgment,
  type ProductJudgment,
} from "@/services/productJudgment";
import { getWorkEntries } from "@/services/workEntryService";

interface BreakdownItem {
  field: string;
  points: number;
  max: number;
  met: boolean;
  suggestion: string;
}

const cache = new Map<
  string,
  {
    score: number;
    breakdown: BreakdownItem[];
    productJudgment: ProductJudgment;
    ts: number;
  }
>();
const CACHE_TTL_MS = 5 * 60 * 1000;
const MAX_CACHE_SIZE = 1000;

function evictOldest() {
  if (cache.size >= MAX_CACHE_SIZE) {
    let oldestKey: string | null = null;
    let oldestTs = Infinity;
    for (const [k, v] of cache) {
      if (v.ts < oldestTs) {
        oldestTs = v.ts;
        oldestKey = k;
      }
    }
    if (oldestKey) {
      cache.delete(oldestKey);
    }
  }
}

export async function GET(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const cached = cache.get(decoded.uid);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    return NextResponse.json({
      score: cached.score,
      breakdown: cached.breakdown,
      productJudgment: cached.productJudgment,
    });
  }

  const builder = await getBuilder(decoded.uid);
  if (!builder) {
    return NextResponse.json(
      { error: "Builder profile not found" },
      { status: 404 },
    );
  }

  const [projects, vouches, workEntries] = await Promise.all([
    getBuilderProjects(decoded.uid),
    getVouchesForBuilder(decoded.uid),
    getWorkEntries(decoded.uid, { limit: 200 }),
  ]);

  const evidenceSourcesSnap = await adminDb
    .collection("builders")
    .doc(decoded.uid)
    .collection("evidenceSources")
    .where("status", "==", "connected")
    .limit(1)
    .get();

  const metricsSnap = await adminDb
    .collection("builders")
    .doc(decoded.uid)
    .collection("metrics")
    .limit(1)
    .get();

  const canvasSnap = await adminDb
    .collection("builders")
    .doc(decoded.uid)
    .collection("canvas")
    .doc("default")
    .get();

  const breakdown: BreakdownItem[] = [];

  const hasName = !!builder.name?.trim();
  breakdown.push({
    field: "name",
    points: hasName ? 5 : 0,
    max: 5,
    met: hasName,
    suggestion: "Add your display name",
  });

  const hasAvatar = !!builder.avatarUrl;
  breakdown.push({
    field: "avatar",
    points: hasAvatar ? 5 : 0,
    max: 5,
    met: hasAvatar,
    suggestion: "Upload a profile photo",
  });

  const hasOneLiner = !!builder.oneLiner?.trim();
  breakdown.push({
    field: "oneLiner",
    points: hasOneLiner ? 5 : 0,
    max: 5,
    met: hasOneLiner,
    suggestion: "Add a one-liner describing what you build",
  });

  const hasBio = !!builder.bio?.trim();
  breakdown.push({
    field: "bio",
    points: hasBio ? 5 : 0,
    max: 5,
    met: hasBio,
    suggestion: "Write a short bio",
  });

  const hasHandle = !!builder.handle;
  breakdown.push({
    field: "handle",
    points: hasHandle ? 5 : 0,
    max: 5,
    met: hasHandle,
    suggestion: "Set a custom handle",
  });

  const hasProject = projects.length > 0;
  breakdown.push({
    field: "project",
    points: hasProject ? 5 : 0,
    max: 5,
    met: hasProject,
    suggestion: "Add at least one project",
  });

  const hasEvidenceSource =
    !evidenceSourcesSnap.empty || !!builder.githubAccessToken;
  breakdown.push({
    field: "evidenceSource",
    points: hasEvidenceSource ? 10 : 0,
    max: 10,
    met: hasEvidenceSource,
    suggestion: "Connect GitHub or another evidence source",
  });

  // Milestone-grade updates are public work entries carrying a narrative
  // (storage convergence).
  const publishedUpdates = workEntries.filter(
    (e) => e.narrative && e.visibility === "public",
  );
  const has3Updates = publishedUpdates.length >= 3;
  breakdown.push({
    field: "milestones",
    points: has3Updates ? 15 : 0,
    max: 15,
    met: has3Updates,
    suggestion: "Publish at least 3 updates with what you shipped",
  });

  const completedVouches = vouches.filter((v) => v.completedAt && v.text);
  const has1Vouch = completedVouches.length >= 1;
  breakdown.push({
    field: "vouch",
    points: has1Vouch ? 15 : 0,
    max: 15,
    met: has1Vouch,
    suggestion: "Get at least one vouch",
  });

  const has1Metric = !metricsSnap.empty;
  breakdown.push({
    field: "metric",
    points: has1Metric ? 10 : 0,
    max: 10,
    met: has1Metric,
    suggestion: "Add at least one metric",
  });

  const privacy = builder.privacy ?? "private";
  const isAccessible = privacy === "public" || privacy === "link";
  breakdown.push({
    field: "privacy",
    points: isAccessible ? 10 : 0,
    max: 10,
    met: isAccessible,
    suggestion: "Set profile to public or link-shared",
  });

  const hasLiveUrl =
    builder.projectUrlStatus === "live" ||
    projects.some((p) => p.projectUrlStatus === "live");
  breakdown.push({
    field: "liveUrl",
    points: hasLiveUrl ? 5 : 0,
    max: 5,
    met: hasLiveUrl,
    suggestion: "Add a live project URL",
  });

  const isNonCodeTrack = !!(
    builder.evidenceTrack &&
    ["product", "content", "service", "impact"].includes(builder.evidenceTrack)
  );
  const canvasData = canvasSnap.exists
    ? (canvasSnap.data() as Record<string, unknown>)
    : null;
  const canvasBlocks = (canvasData?.["blocks"] ?? {}) as Record<string, string>;
  const hasCanvas =
    Object.values(canvasBlocks).filter((v) => v?.trim()).length >= 3;
  const canvasRelevant = isNonCodeTrack && hasCanvas;
  if (isNonCodeTrack) {
    breakdown.push({
      field: "canvas",
      points: canvasRelevant ? 5 : 0,
      max: 5,
      met: canvasRelevant,
      suggestion: "Fill out your Impact Canvas",
    });
  }

  const score = breakdown.reduce((sum, b) => sum + b.points, 0);
  const productJudgment = computeProductJudgment({
    builder,
    projects,
    vouches,
    workEntries,
    metrics: metricsSnap.docs.map((doc) => doc.data()),
  });

  evictOldest();
  cache.set(decoded.uid, { score, breakdown, productJudgment, ts: Date.now() });

  return NextResponse.json({ score, breakdown, productJudgment });
}
