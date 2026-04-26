// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// COACH AGENT TOOLS
// Context assembly functions. Read-only — agent has no write tools.
// Per spec §7.1: these are internal, not exposed as HTTP.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import type { BuilderContext, EvidenceBundle, PodContext } from "./types";

import { adminDb } from "@/services/firebaseAdmin";
import { getWorkEntries } from "@/services/workEntryService";
import type {
  Builder,
  Metric,
  Milestone,
  Pod,
  Project,
} from "@/types/accelerator";

// ── Builder Context ─────────────────────────────────────────────────

export async function readBuilderContext(
  builderId: string,
): Promise<BuilderContext | null> {
  const builderDoc = await adminDb.collection("builders").doc(builderId).get();
  if (!builderDoc.exists) {
    return null;
  }

  const builder = builderDoc.data() as Builder;

  // Get projects
  const projectsSnap = await adminDb
    .collection("builders")
    .doc(builderId)
    .collection("projects")
    .orderBy("lastActiveAt", "desc")
    .limit(5)
    .get();
  const projects = projectsSnap.docs.map((d) => {
    const data = d.data() as Project;
    return {
      id: d.id,
      title: data.title,
      description: data.description,
      projectUrl: data.projectUrl,
    };
  });

  // Get recent published milestones
  const milestonesSnap = await adminDb
    .collection("builders")
    .doc(builderId)
    .collection("milestones")
    .where("publishedAt", "!=", null)
    .orderBy("publishedAt", "desc")
    .limit(5)
    .get();
  const recentMilestones = milestonesSnap.docs.map((d) => {
    const data = d.data() as Milestone;
    const publishedAt = data.publishedAt as unknown;
    return {
      id: d.id,
      shipped: data.shipped,
      learned: data.learned,
      next: data.next,
      publishedAt:
        publishedAt &&
        typeof (publishedAt as { toDate?: () => Date }).toDate === "function"
          ? (publishedAt as { toDate: () => Date }).toDate()
          : undefined,
      metric: data.metric,
    };
  });

  // Get metric summaries (latest per label)
  const metricsSnap = await adminDb
    .collection("builders")
    .doc(builderId)
    .collection("metrics")
    .orderBy("recordedAt", "desc")
    .limit(50)
    .get();

  const metricSummaries: BuilderContext["metricSummaries"] = {};
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  for (const doc of metricsSnap.docs) {
    const m = doc.data() as Metric;
    const label = m.customLabel ?? m.label;
    if (!metricSummaries[label]) {
      metricSummaries[label] = {
        latest: m.value,
        delta30d: 0,
        unit: m.unit,
      };
    }
    // Find 30d ago value for delta
    const recordedAt = m.recordedAt as unknown;
    const date =
      recordedAt &&
      typeof (recordedAt as { toDate?: () => Date }).toDate === "function"
        ? (recordedAt as { toDate: () => Date }).toDate()
        : new Date();
    if (date <= thirtyDaysAgo && metricSummaries[label].delta30d === 0) {
      metricSummaries[label].delta30d = metricSummaries[label].latest - m.value;
    }
  }

  // Get vouch count
  const vouchesSnap = await adminDb
    .collection("builders")
    .doc(builderId)
    .collection("vouches")
    .where("completedAt", "!=", null)
    .get();
  const vouchCount = vouchesSnap.size;

  // Extract notable phrases from bio and oneLiner
  const notablePhrases: string[] = [];
  if (builder.oneLiner) {
    notablePhrases.push(builder.oneLiner);
  }
  if (builder.bio) {
    // Extract first sentence or up to 100 chars
    const firstSentence = builder.bio.split(/[.!?]/)[0];
    if (firstSentence && firstSentence.length <= 100) {
      notablePhrases.push(firstSentence);
    }
  }

  return {
    builder: {
      uid: builder.uid,
      handle: builder.handle,
      name: builder.name,
      oneLiner: builder.oneLiner,
      evidenceTrack: builder.evidenceTrack,
      cohortId: builder.cohortId,
      currentWeek: builder.currentWeek,
      targetRoles: builder.targetRoles,
      school: builder.school,
      major: builder.major,
    },
    projects,
    recentMilestones,
    metricSummaries,
    vouchCount,
    notablePhrases,
  };
}

// ── Evidence Bundle ─────────────────────────────────────────────────

export async function readEvidenceBundle(
  builderId: string,
  sinceDays: number = 7,
): Promise<EvidenceBundle> {
  const since = new Date(Date.now() - sinceDays * 24 * 60 * 60 * 1000);
  const entries = await getWorkEntries(builderId, { limit: 100 });

  // Filter to recent entries
  const recent = entries.filter((e) => e.occurredAt >= since);

  const bundle: EvidenceBundle = {};

  // Group by source
  const github = recent.filter(
    (e) => e.source === "github_commit" || e.source === "github_release",
  );
  if (github.length > 0) {
    bundle.github = {
      commits: github
        .filter((e) => e.source === "github_commit")
        .map((e) => ({
          sha: e.githubData?.sha ?? "",
          message: e.githubData?.message ?? e.title,
          repo: e.githubData?.repoName ?? "",
          occurredAt: e.occurredAt,
        })),
      releases: github
        .filter((e) => e.source === "github_release")
        .map((e) => ({
          tag: e.githubData?.releaseTag ?? "",
          name: e.githubData?.releaseName ?? e.title,
          repo: e.githubData?.repoName ?? "",
          occurredAt: e.occurredAt,
        })),
    };
  }

  const gbpReviews = recent.filter((e) => e.source === "gbp_review");
  if (gbpReviews.length > 0) {
    bundle.gbp = {
      recentReviews: gbpReviews.map((e) => ({
        id: e.id,
        rating: e.gbpData?.starRating ?? 0,
        comment: e.title,
        occurredAt: e.occurredAt,
      })),
      ratingDelta: { current: 0, delta30d: 0 }, // Would need separate metric query
    };
  }

  const manual = recent.filter((e) => e.source === "manual");
  if (manual.length > 0) {
    bundle.manual = {
      entries: manual.map((e) => ({
        id: e.id,
        title: e.title,
        occurredAt: e.occurredAt,
      })),
    };
  }

  // Instagram, Square, Substack would be similar patterns

  return bundle;
}

// ── Pod Context ─────────────────────────────────────────────────────

export async function readPodContext(
  builderId: string,
): Promise<PodContext | null> {
  const builderDoc = await adminDb.collection("builders").doc(builderId).get();
  if (!builderDoc.exists) {
    return null;
  }

  const builder = builderDoc.data() as Builder;
  if (!builder.podId) {
    return null;
  }

  const podDoc = await adminDb.collection("pods").doc(builder.podId).get();
  if (!podDoc.exists) {
    return null;
  }

  const pod = podDoc.data() as Pod;

  // Count milestones this week across pod members
  const weekStart = getWeekStart(new Date());
  const memberMilestones: number[] = [];

  const members = pod.memberUids ?? pod.memberIds ?? [];
  for (const memberId of members) {
    const snap = await adminDb
      .collection("builders")
      .doc(memberId)
      .collection("milestones")
      .where("publishedAt", ">=", weekStart)
      .get();
    memberMilestones.push(snap.size);
  }

  const sorted = memberMilestones.slice().sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)] ?? 0;

  const builderMilestonesSnap = await adminDb
    .collection("builders")
    .doc(builderId)
    .collection("milestones")
    .where("publishedAt", ">=", weekStart)
    .get();
  const builderMilestones = builderMilestonesSnap.size;

  // Simple drift heuristic
  let driftLevel: PodContext["driftLevel"] = "green";
  if (builderMilestones === 0 && median > 0) {
    driftLevel = "yellow";
  }
  if (builderMilestones === 0 && median >= 2) {
    driftLevel = "red";
  }

  return {
    pod: {
      name: pod.name,
      memberCount: members.length,
      accountabilityPartnerUid: undefined, // Would need separate lookup
    },
    weeklyMedianPublishedMilestones: median,
    builderWeeklyPublishedMilestones: builderMilestones,
    driftLevel,
  };
}

// ── Helpers ─────────────────────────────────────────────────────────

function getWeekStart(date: Date): Date {
  const d = new Date(date);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1); // Monday
  d.setDate(diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

/**
 * Format context for prompt caching.
 * Returns a string block suitable for <cached context> section.
 */
export function formatContextForPrompt(
  builderContext: BuilderContext,
  evidenceBundle: EvidenceBundle,
  podContext: PodContext | null,
): string {
  const parts: string[] = [];

  // Builder context
  parts.push(`<builder_context>`);
  parts.push(`Name: ${builderContext.builder.name}`);
  parts.push(`Handle: @${builderContext.builder.handle}`);
  if (builderContext.builder.oneLiner) {
    parts.push(`One-liner: ${builderContext.builder.oneLiner}`);
  }
  if (builderContext.builder.school) {
    parts.push(`School: ${builderContext.builder.school}`);
  }
  if (builderContext.builder.major) {
    parts.push(`Major: ${builderContext.builder.major}`);
  }
  if (builderContext.builder.evidenceTrack) {
    parts.push(`Track: ${builderContext.builder.evidenceTrack}`);
  }
  if (builderContext.builder.currentWeek) {
    parts.push(`Current Week: ${builderContext.builder.currentWeek}`);
  }
  if (builderContext.builder.targetRoles?.length) {
    parts.push(
      `Target Roles: ${builderContext.builder.targetRoles.join(", ")}`,
    );
  }
  parts.push(`Vouch Count: ${builderContext.vouchCount}`);
  parts.push(`</builder_context>`);

  // Projects
  if (builderContext.projects.length > 0) {
    parts.push(`<projects>`);
    for (const p of builderContext.projects) {
      parts.push(
        `- ${p.title}: ${p.description ?? ""}${p.projectUrl ? ` (${p.projectUrl})` : ""}`,
      );
    }
    parts.push(`</projects>`);
  }

  // Recent milestones
  if (builderContext.recentMilestones.length > 0) {
    parts.push(`<recent_milestones>`);
    for (const m of builderContext.recentMilestones) {
      parts.push(`[${m.id}] Shipped: ${m.shipped}`);
      if (m.metric) {
        parts.push(
          `  Metric: ${m.metric.value} ${m.metric.unit} (${m.metric.label})`,
        );
      }
    }
    parts.push(`</recent_milestones>`);
  }

  // Metrics
  const metricLabels = Object.keys(builderContext.metricSummaries);
  if (metricLabels.length > 0) {
    parts.push(`<metrics>`);
    for (const label of metricLabels) {
      const m = builderContext.metricSummaries[label]!;
      parts.push(
        `${label}: ${m.latest} ${m.unit} (delta 30d: ${m.delta30d > 0 ? "+" : ""}${m.delta30d})`,
      );
    }
    parts.push(`</metrics>`);
  }

  // Evidence bundle
  parts.push(`<evidence_bundle>`);

  if (evidenceBundle.github) {
    parts.push(`GitHub Commits (${evidenceBundle.github.commits.length}):`);
    for (const c of evidenceBundle.github.commits.slice(0, 10)) {
      parts.push(`  [${c.sha}] ${c.repo}: ${c.message}`);
    }
    if (evidenceBundle.github.releases.length > 0) {
      parts.push(`GitHub Releases (${evidenceBundle.github.releases.length}):`);
      for (const r of evidenceBundle.github.releases.slice(0, 5)) {
        parts.push(`  ${r.repo}: ${r.tag} - ${r.name}`);
      }
    }
  }

  if (evidenceBundle.gbp?.recentReviews.length) {
    parts.push(`GBP Reviews (${evidenceBundle.gbp.recentReviews.length}):`);
    for (const r of evidenceBundle.gbp.recentReviews.slice(0, 5)) {
      parts.push(`  [${r.id}] ${r.rating} stars: ${r.comment.slice(0, 100)}`);
    }
  }

  if (evidenceBundle.manual?.entries.length) {
    parts.push(`Manual Entries (${evidenceBundle.manual.entries.length}):`);
    for (const e of evidenceBundle.manual.entries.slice(0, 10)) {
      parts.push(`  [${e.id}] ${e.title}`);
    }
  }

  parts.push(`</evidence_bundle>`);

  // Pod context
  if (podContext) {
    parts.push(`<pod_context>`);
    parts.push(
      `Pod: ${podContext.pod.name} (${podContext.pod.memberCount} members)`,
    );
    parts.push(
      `Pod median milestones this week: ${podContext.weeklyMedianPublishedMilestones}`,
    );
    parts.push(
      `Your milestones this week: ${podContext.builderWeeklyPublishedMilestones}`,
    );
    parts.push(`Drift level: ${podContext.driftLevel}`);
    parts.push(`</pod_context>`);
  }

  return parts.join("\n");
}

/**
 * Check if builder has enough evidence to generate meaningful content.
 */
export function hasMinimalEvidence(evidence: EvidenceBundle): boolean {
  let count = 0;
  if (evidence.github?.commits.length) {
    count += evidence.github.commits.length;
  }
  if (evidence.github?.releases.length) {
    count += evidence.github.releases.length;
  }
  if (evidence.gbp?.recentReviews.length) {
    count += evidence.gbp.recentReviews.length;
  }
  if (evidence.manual?.entries.length) {
    count += evidence.manual.entries.length;
  }
  if (evidence.instagram?.recentPosts.length) {
    count += evidence.instagram.recentPosts.length;
  }
  if (evidence.substack?.recentPosts.length) {
    count += evidence.substack.recentPosts.length;
  }
  if (evidence.square?.recentOrders.length) {
    count += evidence.square.recentOrders.length;
  }
  return count >= 1;
}
