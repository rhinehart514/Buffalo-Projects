// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// OPERATOR AGENT CONTEXT ASSEMBLY
// Read-only functions that gather context for agent prompts
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import type {
  ChapterContext,
  CohortContext,
  CohortContextBuilder,
  SponsorHistory,
} from "./types";

import {
  COHORT_DRIFT_MILESTONE_QUERY_LIMIT,
  cohortStartDateOrNow,
  computeBuilderDriftLevel,
} from "@/services/cohortDrift";
import { adminDb } from "@/services/firebaseAdmin";
import type { Builder, Chapter, Sponsor, Track } from "@/types/accelerator";

// ── Helpers ─────────────────────────────────────────────────────────

function toDate(v: unknown): Date {
  if (v instanceof Date) {
    return v;
  }
  if (v && typeof (v as { toDate?: () => Date }).toDate === "function") {
    return (v as { toDate: () => Date }).toDate();
  }
  return new Date();
}

function computeCurrentWeek(startDate: Date, weeks: number): number {
  const now = Date.now();
  const start = startDate.getTime();
  const weekMs = 7 * 24 * 60 * 60 * 1000;
  const elapsed = now - start;
  if (elapsed < 0) {
    return 0;
  }
  const week = Math.floor(elapsed / weekMs) + 1;
  return Math.min(week, weeks);
}

function deriveStrengthsHint(builder: Builder): string | undefined {
  const parts: string[] = [];
  if (builder.oneLiner) {
    parts.push(builder.oneLiner);
  }
  if (builder.bio) {
    parts.push(builder.bio.slice(0, 100));
  }
  if (builder.targetRoles?.length) {
    parts.push(`Looking for: ${builder.targetRoles.slice(0, 3).join(", ")}`);
  }
  return parts.length > 0 ? parts.join(" | ").slice(0, 200) : undefined;
}

// ── Context Readers ─────────────────────────────────────────────────

/**
 * Reads full cohort context for agent prompts.
 * Validates that the cohort belongs to the specified chapter.
 */
export async function readCohortContext(
  cohortId: string,
  chapterId: string,
): Promise<CohortContext | null> {
  const cohortSnap = await adminDb.collection("cohorts").doc(cohortId).get();
  if (!cohortSnap.exists) {
    return null;
  }

  const cohortData = cohortSnap.data() as Record<string, unknown>;
  if (cohortData["chapterId"] !== chapterId) {
    return null;
  }

  const chapterSnap = await adminDb.collection("chapters").doc(chapterId).get();
  if (!chapterSnap.exists) {
    return null;
  }

  const chapterData = chapterSnap.data() as Chapter;

  const startDate = toDate(cohortData["startDate"]);
  const endDate = toDate(cohortData["endDate"]);
  const weeks = (cohortData["weeks"] as number) ?? 5;
  const podSize = (cohortData["podSize"] as number) ?? 4;
  const status =
    (cohortData["status"] as "upcoming" | "active" | "completed") ?? "upcoming";

  const cohort: CohortContext["cohort"] = {
    id: cohortSnap.id,
    name: (cohortData["name"] as string) ?? "",
    slug: (cohortData["slug"] as string) ?? "",
    weeks,
    startDate,
    endDate,
    podSize,
    status,
    currentWeek:
      status === "active" ? computeCurrentWeek(startDate, weeks) : undefined,
  };

  const chapter: CohortContext["chapter"] = {
    id: chapterData.id,
    name: chapterData.name,
    city: chapterData.city,
  };

  // Load builders
  const builderIds = (cohortData["builderIds"] ?? []) as string[];
  const builders: CohortContextBuilder[] = [];

  if (builderIds.length > 0) {
    // Firestore "in" queries limited to 30 items
    const batches = [];
    for (let i = 0; i < builderIds.length; i += 30) {
      batches.push(builderIds.slice(i, i + 30));
    }

    for (const batch of batches) {
      const snap = await adminDb
        .collection("builders")
        .where("__name__", "in", batch)
        .get();

      for (const doc of snap.docs) {
        const b = doc.data() as Builder;
        builders.push({
          uid: doc.id,
          name: b.name,
          handle: b.handle,
          track: b.track,
          evidenceTrack: b.evidenceTrack,
          targetRoles: b.targetRoles,
          aiTools: b.aiTools,
          availability: b.availability,
          timezone: undefined, // TODO: add timezone to Builder type if needed
          priorPodMemberships: b.alumniOf,
          strengthsHint: deriveStrengthsHint(b),
        });
      }
    }
  }

  // Load pods if they exist
  const podsSnap = await adminDb
    .collection("cohorts")
    .doc(cohortId)
    .collection("pods")
    .get();

  const pods = podsSnap.docs.map((doc) => {
    const data = doc.data() as Record<string, unknown>;
    return {
      id: doc.id,
      name: (data["name"] as string) ?? "",
      leadUid: (data["leadUid"] as string) ?? null,
      memberUids: (data["memberUids"] as string[]) ?? [],
    };
  });

  return {
    cohort,
    chapter,
    builders,
    pods: pods.length > 0 ? pods : undefined,
  };
}

/**
 * Reads chapter context including active sponsors and partners.
 */
export async function readChapterContext(
  chapterId: string,
): Promise<ChapterContext | null> {
  const chapterSnap = await adminDb.collection("chapters").doc(chapterId).get();
  if (!chapterSnap.exists) {
    return null;
  }

  const chapterData = chapterSnap.data() as Chapter;

  const chapter: ChapterContext["chapter"] = {
    id: chapterData.id,
    name: chapterData.name,
    city: chapterData.city,
    website: chapterData.website,
  };

  // Load active sponsors (committed or paid)
  const sponsorsSnap = await adminDb
    .collection("chapters")
    .doc(chapterId)
    .collection("sponsors")
    .where("stage", "in", ["committed", "paid"])
    .get();

  const activeSponsors = sponsorsSnap.docs.map((doc) => {
    const s = doc.data() as Sponsor;
    return {
      id: doc.id,
      companyName: s.companyName,
      tier: s.tier,
      contactName: s.contactName,
    };
  });

  // Load active partners (organizations with active agreements)
  const agreementsSnap = await adminDb
    .collection("partnerAgreements")
    .where("chapterId", "==", chapterId)
    .where("stage", "==", "active")
    .get();

  const partnerIds = agreementsSnap.docs.map(
    (d) => (d.data() as Record<string, unknown>)["partnerId"] as string,
  );

  const activePartners: ChapterContext["activePartners"] = [];
  for (const partnerId of partnerIds) {
    const orgSnap = await adminDb
      .collection("organizations")
      .doc(partnerId)
      .get();
    if (orgSnap.exists) {
      const org = orgSnap.data() as Record<string, unknown>;
      activePartners.push({
        id: orgSnap.id,
        name: (org["name"] as string) ?? "",
        type: (org["type"] as string) ?? "",
      });
    }
  }

  // Load current active cohort if any
  const activeCohortSnap = await adminDb
    .collection("cohorts")
    .where("chapterId", "==", chapterId)
    .where("status", "==", "active")
    .limit(1)
    .get();

  let currentCohort: CohortContext | undefined;
  if (!activeCohortSnap.empty) {
    const cohortDoc = activeCohortSnap.docs[0]!;
    currentCohort =
      (await readCohortContext(cohortDoc.id, chapterId)) ?? undefined;
  }

  return {
    chapter,
    activeSponsors,
    activePartners,
    currentCohort,
  };
}

/**
 * Reads sponsor history for follow-up drafting.
 */
export async function readSponsorHistory(
  sponsorId: string,
  chapterId: string,
): Promise<SponsorHistory | null> {
  const sponsorRef = adminDb
    .collection("chapters")
    .doc(chapterId)
    .collection("sponsors")
    .doc(sponsorId);

  const sponsorSnap = await sponsorRef.get();
  if (!sponsorSnap.exists) {
    return null;
  }

  const s = sponsorSnap.data() as Sponsor;

  const chapterSnap = await adminDb.collection("chapters").doc(chapterId).get();
  if (!chapterSnap.exists) {
    return null;
  }

  const chapterData = chapterSnap.data() as Chapter;

  const sponsor: SponsorHistory["sponsor"] = {
    id: sponsorSnap.id,
    companyName: s.companyName,
    contactName: s.contactName,
    contactEmail: s.contactEmail,
    stage: s.stage,
    tier: s.tier,
    amount: s.amount,
    notes: s.notes,
    lastTouch: s.lastTouch ? toDate(s.lastTouch) : undefined,
  };

  const chapter: SponsorHistory["chapter"] = {
    id: chapterData.id,
    name: chapterData.name,
    city: chapterData.city,
  };

  // For now, prior engagements would require cohort-sponsor linking
  // which may not exist yet. Return empty array.
  const priorEngagements: SponsorHistory["priorEngagements"] = [];

  const chapterMetrics: SponsorHistory["chapterMetrics"] = {
    totalBuilders: chapterData.stats?.totalBuilders ?? 0,
    totalAlumni: chapterData.stats?.totalAlumni ?? 0,
    lastCohortShipRate: chapterData.stats?.lastCohortShipRate,
  };

  return {
    sponsor,
    chapter,
    priorEngagements,
    chapterMetrics,
  };
}

/**
 * Reads builder signals for drift nudge generation.
 * Returns builders with yellow or red drift levels.
 */
export interface BuilderSignal {
  uid: string;
  name: string;
  handle: string;
  track: Track;
  driftLevel: "yellow" | "red";
  daysSinceLastPublishedMilestone: number;
  mostRecentWorkTitle?: string;
  podId?: string;
  podName?: string;
  accountabilityPartnerUid?: string;
  accountabilityPartnerName?: string;
}

export async function readBuilderSignalsForCohort(
  cohortId: string,
  chapterId: string,
): Promise<BuilderSignal[]> {
  const cohortSnap = await adminDb.collection("cohorts").doc(cohortId).get();
  if (!cohortSnap.exists) {
    return [];
  }

  const cohortData = cohortSnap.data() as Record<string, unknown>;
  if (cohortData["chapterId"] !== chapterId) {
    return [];
  }

  const builderIds = (cohortData["builderIds"] ?? []) as string[];
  if (builderIds.length === 0) {
    return [];
  }

  const cohortStartDate = cohortStartDateOrNow(cohortData["startDate"]);

  const signals: BuilderSignal[] = [];
  const now = Date.now();
  const oneWeekAgo = new Date(now - 7 * 24 * 60 * 60 * 1000);
  const twoWeeksAgo = new Date(now - 14 * 24 * 60 * 60 * 1000);

  // Load pods for partner lookups
  const podsSnap = await adminDb
    .collection("cohorts")
    .doc(cohortId)
    .collection("pods")
    .get();

  const podsByMember = new Map<
    string,
    { podId: string; podName: string; pairs: [string, string][] }
  >();
  for (const podDoc of podsSnap.docs) {
    const data = podDoc.data() as Record<string, unknown>;
    const memberUids = (data["memberUids"] as string[]) ?? [];
    const pairs = (data["accountabilityPairs"] as [string, string][]) ?? [];
    for (const uid of memberUids) {
      podsByMember.set(uid, {
        podId: podDoc.id,
        podName: (data["name"] as string) ?? "",
        pairs,
      });
    }
  }

  // Process builders in batches
  for (let i = 0; i < builderIds.length; i += 30) {
    const batch = builderIds.slice(i, i + 30);
    const snap = await adminDb
      .collection("builders")
      .where("__name__", "in", batch)
      .get();

    for (const doc of snap.docs) {
      const b = doc.data() as Builder;

      // Check milestones
      const milestonesSnap = await adminDb
        .collection("builders")
        .doc(doc.id)
        .collection("milestones")
        .where("publishedAt", "!=", null)
        .orderBy("publishedAt", "desc")
        .limit(COHORT_DRIFT_MILESTONE_QUERY_LIMIT)
        .get();

      const publishedDates = milestonesSnap.docs.map((m) => {
        const mData = m.data() as Record<string, unknown>;
        return toDate(mData["publishedAt"]);
      });

      const lastPublished = publishedDates[0];
      const daysSinceLastPublished = lastPublished
        ? Math.floor((now - lastPublished.getTime()) / (1000 * 60 * 60 * 24))
        : 999;

      const hasThisWeek = publishedDates.some((d) => d >= oneWeekAgo);
      const hasLast2Weeks = publishedDates.some((d) => d >= twoWeeksAgo);

      const lastActive = b.lastActiveAt ? toDate(b.lastActiveAt) : null;

      const evidenceSnap = await adminDb
        .collection("builders")
        .doc(doc.id)
        .collection("evidenceSources")
        .where("status", "==", "connected")
        .limit(1)
        .get();

      const driftLevel = computeBuilderDriftLevel({
        nowMs: now,
        lastActiveAt: lastActive,
        publishedMilestoneThisWeek: hasThisWeek,
        publishedMilestoneLast2Weeks: hasLast2Weeks,
        hasEvidenceSources: !evidenceSnap.empty,
        cohortStartDate,
      });

      if (driftLevel === "green") {
        continue;
      }

      // Get most recent work entry
      const workSnap = await adminDb
        .collection("builders")
        .doc(doc.id)
        .collection("workEntries")
        .orderBy("occurredAt", "desc")
        .limit(1)
        .get();

      const mostRecentWorkTitle = workSnap.empty
        ? undefined
        : ((workSnap.docs[0]!.data() as Record<string, unknown>)[
            "title"
          ] as string);

      // Get pod and partner info
      const podInfo = podsByMember.get(doc.id);
      let accountabilityPartnerUid: string | undefined;
      let accountabilityPartnerName: string | undefined;

      if (podInfo?.pairs) {
        for (const [a, b] of podInfo.pairs) {
          if (a === doc.id) {
            accountabilityPartnerUid = b;
            break;
          }
          if (b === doc.id) {
            accountabilityPartnerUid = a;
            break;
          }
        }

        if (accountabilityPartnerUid) {
          const partnerSnap = await adminDb
            .collection("builders")
            .doc(accountabilityPartnerUid)
            .get();
          if (partnerSnap.exists) {
            accountabilityPartnerName = (partnerSnap.data() as Builder).name;
          }
        }
      }

      signals.push({
        uid: doc.id,
        name: b.name,
        handle: b.handle,
        track: b.track,
        driftLevel,
        daysSinceLastPublishedMilestone: daysSinceLastPublished,
        mostRecentWorkTitle,
        podId: podInfo?.podId,
        podName: podInfo?.podName,
        accountabilityPartnerUid,
        accountabilityPartnerName,
      });
    }
  }

  return signals;
}

/**
 * Get curriculum info for a given week.
 */
export function getWeekCurriculum(
  week: number,
  track: Track,
): {
  title: string;
  description: string;
  deliverable: string;
} | null {
  // Inline curriculum data to avoid circular import issues
  const curriculumData: Record<
    1 | 2 | 3 | 4 | 5,
    {
      builder: { title: string; description: string; deliverable: string };
      operator: { title: string; description: string; deliverable: string };
    }
  > = {
    1: {
      builder: {
        title: "Orientation + Problem Selection",
        description:
          "Distribution-first mindset. Pick a real problem after talking to real people.",
        deliverable: "Validated problem statement + 60-second pitch video",
      },
      operator: {
        title: "Orientation + Operator Toolkit",
        description:
          "Understand modern operator workflows and set up your personal stack.",
        deliverable:
          "Personal toolkit audit + scoped portfolio project direction",
      },
    },
    2: {
      builder: {
        title: "Build Sprint",
        description:
          "Ship the smallest useful MVP with fast, practical tooling.",
        deliverable: "Live MVP with a shareable URL",
      },
      operator: {
        title: "Vibe Coding + Agent Workflows",
        description:
          "Build your first real tool and automate one meaningful workflow.",
        deliverable: "Working tool + one automation that saves real time",
      },
    },
    3: {
      builder: {
        title: "Distribution + First Users",
        description: "Pick one channel and get your first real users manually.",
        deliverable:
          "First 10 real users (not friends/family) using your product",
      },
      operator: {
        title: "Automation + GEO + Analysis",
        description:
          "Connect tools, improve visibility, and run stronger strategic analysis.",
        deliverable:
          "Multi-step workflow + GEO optimization brief for your project",
      },
    },
    4: {
      builder: {
        title: "Iterate + Growth Systems",
        description:
          "Use feedback and data to improve retention and set up repeatable growth.",
        deliverable:
          "Updated product + clear growth dashboard and next-step plan",
      },
      operator: {
        title: "Portfolio Build Sprint",
        description:
          "Execute your capstone sprint and get your portfolio project production-ready.",
        deliverable: "Deployed, functional portfolio project",
      },
    },
    5: {
      builder: {
        title: "Demo Day Prep + Demo Day",
        description:
          "Craft the story, rehearse the pitch, and present what you built.",
        deliverable: "Demo Day presentation + published project showcase",
      },
      operator: {
        title: "Storytelling + Portfolio Showcase",
        description: "Turn your work into a narrative and present it clearly.",
        deliverable: "Portfolio showcase presentation + case study package",
      },
    },
  };

  if (week < 1 || week > 5) {
    return null;
  }
  const weekNum = week as 1 | 2 | 3 | 4 | 5;
  const weekData = curriculumData[weekNum];
  if (!weekData) {
    return null;
  }

  const trackKey = track === "operator" ? "operator" : "builder";
  return weekData[trackKey];
}
