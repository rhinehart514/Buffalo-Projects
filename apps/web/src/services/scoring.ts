// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// BUFFALO PROJECTS — DIFFERENTIATION SCORING (W2, v0 deterministic)
// Inputs: builder + projects + milestones + vouches + workEntries
// Outputs: standout / ai_fluency / operator / internship_readiness /
//          founder_potential / cohort_readiness  (0–100 each)
// No ML. Transparent rules. Replace individual formulas later as we
// collect ground truth from placements.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import type { Builder, Project, Vouch, WorkEntry } from "@/types/domain";

export interface ScoringInputs {
  builder: Builder;
  projects: Project[];
  vouches: Vouch[];
  workEntries: WorkEntry[];
}

export interface Scores {
  standout: number;
  ai_fluency: number;
  operator: number;
  internship_readiness: number;
  founder_potential: number;
  cohort_readiness: number;
}

export interface ScoreBreakdown {
  scores: Scores;
  reasons: {
    /** Top 3 things pulling this builder's standout score DOWN */
    gaps: string[];
    /** Strongest positive signals */
    strengths: string[];
  };
}

// ── Helpers ─────────────────────────────────────────────────────────

function clamp(n: number, min = 0, max = 100): number {
  return Math.max(min, Math.min(max, Math.round(n)));
}

const DAY_MS = 86_400_000;

// ── Sub-signals (0–1 normalized) ────────────────────────────────────

function momentum(entries: WorkEntry[]): number {
  // fraction of last 28 days with any work entry
  const cutoff = Date.now() - 28 * DAY_MS;
  const days = new Set<string>();
  for (const e of entries) {
    const t =
      e.occurredAt instanceof Date
        ? e.occurredAt.getTime()
        : Date.parse(String(e.occurredAt));
    if (!Number.isFinite(t) || t < cutoff) {
      continue;
    }
    days.add(e.dateKey ?? new Date(t).toISOString().slice(0, 10));
  }
  return Math.min(1, days.size / 14); // 14 active days in 28 = 1.0
}

function recency(entries: WorkEntry[]): number {
  const mostRecent = entries
    .map((e) =>
      e.occurredAt instanceof Date
        ? e.occurredAt.getTime()
        : Date.parse(String(e.occurredAt)),
    )
    .filter(Number.isFinite)
    .sort((a, b) => b - a)[0];
  if (!mostRecent) {
    return 0;
  }
  const days = (Date.now() - mostRecent) / DAY_MS;
  if (days <= 3) {
    return 1;
  }
  if (days <= 7) {
    return 0.8;
  }
  if (days <= 14) {
    return 0.55;
  }
  if (days <= 30) {
    return 0.3;
  }
  return 0.1;
}

function projectDepth(projects: Project[]): number {
  // more public/link-shared, with URLs + descriptions, scores higher
  if (!projects.length) {
    return 0;
  }
  let score = 0;
  for (const p of projects) {
    let s = 0;
    if (p.privacy === "public") {
      s += 0.5;
    } else if (p.privacy === "link") {
      s += 0.25;
    }
    if (p.projectUrl) {
      s += 0.2;
    }
    if (p.githubRepoUrl) {
      s += 0.2;
    }
    if (p.description && p.description.length > 80) {
      s += 0.1;
    }
    score += Math.min(1, s);
  }
  return Math.min(1, score / 3); // 3 solid projects = 1.0
}

function aiToolsSignal(b: Builder): number {
  const n = b.aiTools?.length ?? 0;
  if (n === 0) {
    return 0;
  }
  if (n >= 4) {
    return 1;
  }
  return n / 4;
}

function vouchesSignal(vouches: Vouch[]): number {
  const complete = vouches.filter((v) => v.completedAt && v.text).length;
  if (complete === 0) {
    return 0;
  }
  if (complete >= 3) {
    return 1;
  }
  return complete / 3;
}

function communicationSignal(b: Builder, projects: Project[]): number {
  let score = 0;
  if (b.oneLiner && b.oneLiner.length >= 20) {
    score += 0.3;
  }
  if (b.bio && b.bio.length >= 80) {
    score += 0.3;
  }
  const described = projects.filter(
    (p) => p.description && p.description.length >= 80,
  ).length;
  score += Math.min(0.4, described * 0.15);
  return Math.min(1, score);
}

// Milestone-grade work entries (those carrying a substantive shipped
// narrative) are the "shipped" signal — post storage convergence there is no
// separate milestone collection.
function shippedSignal(workEntries: WorkEntry[]): number {
  const shipped = workEntries.filter(
    (e) => (e.narrative?.shipped.length ?? 0) >= 20,
  ).length;
  if (!shipped) {
    return 0;
  }
  if (shipped >= 5) {
    return 1;
  }
  return shipped / 5;
}

function githubSignal(b: Builder): number {
  const g = b.githubStats;
  if (!g) {
    return 0;
  }
  let score = 0;
  if (g.repoCount >= 3) {
    score += 0.4;
  } else {
    score += (g.repoCount / 3) * 0.4;
  }
  const recentWeeks = g.commitActivity.slice(-8).reduce((s, n) => s + n, 0);
  if (recentWeeks >= 20) {
    score += 0.4;
  } else {
    score += (recentWeeks / 20) * 0.4;
  }
  if ((g.recentCommits?.length ?? 0) > 0) {
    score += 0.2;
  }
  return Math.min(1, score);
}

function identitySignal(b: Builder): number {
  let score = 0;
  if (b.schoolName || b.school) {
    score += 0.2;
  }
  if (b.major) {
    score += 0.2;
  }
  if (b.gradYear) {
    score += 0.2;
  }
  if (b.targetRoles?.length) {
    score += 0.2;
  }
  if (b.availability) {
    score += 0.2;
  }
  return score;
}

// ── Composite scores ────────────────────────────────────────────────

export function computeScores(input: ScoringInputs): ScoreBreakdown {
  const { builder, projects, vouches, workEntries } = input;

  const sig = {
    momentum: momentum(workEntries),
    recency: recency(workEntries),
    projects: projectDepth(projects),
    ai: aiToolsSignal(builder),
    vouches: vouchesSignal(vouches),
    comms: communicationSignal(builder, projects),
    shipped: shippedSignal(workEntries),
    github: githubSignal(builder),
    identity: identitySignal(builder),
  };

  const standout = clamp(
    100 *
      (0.2 * sig.projects +
        0.18 * sig.shipped +
        0.15 * sig.momentum +
        0.12 * sig.github +
        0.1 * sig.comms +
        0.1 * sig.vouches +
        0.08 * sig.ai +
        0.07 * sig.identity),
  );

  const ai_fluency = clamp(
    100 *
      (0.5 * sig.ai +
        0.2 * sig.projects +
        0.15 * sig.github +
        0.15 * sig.shipped),
  );

  const operator = clamp(
    100 *
      (0.3 * sig.momentum +
        0.25 * sig.shipped +
        0.2 * sig.github +
        0.15 * sig.recency +
        0.1 * sig.projects),
  );

  const internship_readiness = clamp(
    100 *
      (0.25 * sig.identity +
        0.2 * sig.projects +
        0.15 * sig.comms +
        0.15 * sig.vouches +
        0.15 * sig.ai +
        0.1 * sig.recency),
  );

  const founder_potential = clamp(
    100 *
      (0.3 * sig.shipped +
        0.2 * sig.projects +
        0.2 * sig.momentum +
        0.15 * sig.comms +
        0.15 * sig.ai),
  );

  const cohort_readiness = clamp(
    100 *
      (0.25 * sig.momentum +
        0.25 * sig.shipped +
        0.2 * sig.recency +
        0.15 * sig.comms +
        0.15 * sig.identity),
  );

  // ── Gaps + strengths (top 3 each) ────────────────────────────────

  const items: { label: string; value: number; gapAction: string }[] = [
    {
      label: "Momentum",
      value: sig.momentum,
      gapAction: "Ship at least 2 work entries per week for the next month.",
    },
    {
      label: "Projects",
      value: sig.projects,
      gapAction:
        "Make at least one project public with a live URL and a description over 80 chars.",
    },
    {
      label: "Shipped updates",
      value: sig.shipped,
      gapAction:
        "Log 5 updates describing what you shipped and what you learned.",
    },
    {
      label: "AI tools",
      value: sig.ai,
      gapAction: "List the AI tools you actually use in your student profile.",
    },
    {
      label: "Vouches",
      value: sig.vouches,
      gapAction: "Get 3 endorsements from people who've seen you work.",
    },
    {
      label: "Communication",
      value: sig.comms,
      gapAction: "Add a one-liner and a bio that explain who you build for.",
    },
    {
      label: "GitHub",
      value: sig.github,
      gapAction: "Connect GitHub and push to at least 3 repos.",
    },
    {
      label: "Student identity",
      value: sig.identity,
      gapAction:
        "Complete school, major, grad year, target roles, availability.",
    },
  ];

  const sortedWeak = [...items].sort((a, b) => a.value - b.value);
  const sortedStrong = [...items].sort((a, b) => b.value - a.value);

  return {
    scores: {
      standout,
      ai_fluency,
      operator,
      internship_readiness,
      founder_potential,
      cohort_readiness,
    },
    reasons: {
      gaps: sortedWeak
        .filter((i) => i.value < 0.7)
        .slice(0, 3)
        .map((i) => i.gapAction),
      strengths: sortedStrong
        .filter((i) => i.value >= 0.5)
        .slice(0, 3)
        .map((i) => i.label),
    },
  };
}
