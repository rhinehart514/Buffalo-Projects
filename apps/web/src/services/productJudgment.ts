import type { Builder, Project, Vouch, WorkEntry } from "@/types/domain";

export type ProductStage = 0 | 1 | 2 | 3 | 4 | 5;

export type ProductConfidence =
  | "self_reported"
  | "evidence_linked"
  | "third_party"
  | "verified";

export interface ProductJudgment {
  stage: ProductStage;
  stageName:
    | "intent"
    | "artifact"
    | "usage"
    | "signal"
    | "traction"
    | "leverage";
  hasProduct: boolean;
  confidence: ProductConfidence;
  signals: {
    artifact: number;
    usage: number;
    iteration: number;
    userProof: number;
    marketPull: number;
    credibility: number;
    momentum: number;
  };
  evidence: string[];
  gaps: string[];
  nextBestAction: string;
}

export interface ProductJudgmentInputs {
  builder: Builder;
  projects: Project[];
  vouches: Vouch[];
  workEntries: WorkEntry[];
  metrics?: Array<Record<string, unknown>>;
  now?: Date;
}

const DAY_MS = 86_400_000;

function clamp01(n: number): number {
  return Math.max(0, Math.min(1, Number.isFinite(n) ? n : 0));
}

function roundSignal(n: number): number {
  return Math.round(clamp01(n) * 100) / 100;
}

function stageName(stage: ProductStage): ProductJudgment["stageName"] {
  switch (stage) {
    case 5:
      return "leverage";
    case 4:
      return "traction";
    case 3:
      return "signal";
    case 2:
      return "usage";
    case 1:
      return "artifact";
    default:
      return "intent";
  }
}

function dateMs(value: unknown): number {
  if (value instanceof Date) {
    return value.getTime();
  }
  if (value && typeof value === "object" && "toDate" in value) {
    return (value as { toDate: () => Date }).toDate().getTime();
  }
  if (typeof value === "string") {
    return Date.parse(value);
  }
  return Number(value ?? NaN);
}

function hasInspectableProject(project: Project): boolean {
  const bindings = project.evidenceBindings;
  return Boolean(
    project.projectUrl ||
    project.githubRepoUrl ||
    project.coverImageUrl ||
    bindings?.githubRepo ||
    bindings?.customUrls?.length ||
    (project.description && project.description.trim().length >= 40),
  );
}

// A milestone-grade work entry (one carrying a narrative) counts as
// evidence-backed when it has links, photos, a metric, or an integration
// source. Post storage convergence these are work entries, not milestones.
function isEvidenceBackedEntry(entry: WorkEntry): boolean {
  return Boolean(
    entry.evidenceLinks?.length ||
    entry.photoUrls?.length ||
    entry.metric ||
    (entry.source && entry.source !== "manual"),
  );
}

function completedVouches(vouches: Vouch[]): Vouch[] {
  return vouches.filter((v) => v.completedAt && v.text?.trim());
}

function externalWorkEntries(entries: WorkEntry[]): WorkEntry[] {
  return entries.filter(
    (entry) =>
      entry.source !== "manual" &&
      (entry.visibility === "public" || entry.source !== "github_commit"),
  );
}

function activeDays(entries: WorkEntry[], now: Date): number {
  const cutoff = now.getTime() - 28 * DAY_MS;
  const days = new Set<string>();
  for (const entry of entries) {
    const occurredAt = dateMs(entry.occurredAt);
    if (!Number.isFinite(occurredAt) || occurredAt < cutoff) {
      continue;
    }
    days.add(entry.dateKey || new Date(occurredAt).toISOString().slice(0, 10));
  }
  return days.size;
}

function hasMarketMetric(
  narrativeEntries: WorkEntry[],
  metrics: Array<Record<string, unknown>>,
): boolean {
  if (metrics.length > 0) {
    return true;
  }
  return narrativeEntries.some((m) => {
    const label = m.metric?.label.toLowerCase() ?? "";
    return (
      label.includes("revenue") ||
      label.includes("order") ||
      label.includes("customer") ||
      label.includes("subscriber") ||
      label.includes("user") ||
      label.includes("waitlist")
    );
  });
}

function deriveStage(args: {
  hasProduct: boolean;
  usage: number;
  signal: number;
  traction: number;
  leverage: number;
}): ProductStage {
  if (args.leverage >= 0.7) {
    return 5;
  }
  if (args.traction >= 0.7) {
    return 4;
  }
  if (args.signal >= 0.5) {
    return 3;
  }
  if (args.usage >= 0.4) {
    return 2;
  }
  if (args.hasProduct) {
    return 1;
  }
  return 0;
}

function confidence(args: {
  evidenceLinked: boolean;
  thirdParty: boolean;
  verifiedMetric: boolean;
}): ProductConfidence {
  if (args.verifiedMetric) {
    return "verified";
  }
  if (args.thirdParty) {
    return "third_party";
  }
  if (args.evidenceLinked) {
    return "evidence_linked";
  }
  return "self_reported";
}

export function computeProductJudgment(
  input: ProductJudgmentInputs,
): ProductJudgment {
  const { builder, projects, vouches, workEntries } = input;
  const metrics = input.metrics ?? [];
  const now = input.now ?? new Date();

  // Milestone-grade entries (work entries carrying a narrative) are the
  // "shipped update" signal post storage convergence.
  const narrativeEntries = workEntries.filter((e) => e.narrative);

  const inspectableProjects = projects.filter(hasInspectableProject);
  const evidenceMilestones = narrativeEntries.filter(isEvidenceBackedEntry);
  const publicProjects = projects.filter((p) =>
    ["public", "link"].includes(p.privacy),
  );
  const completed = completedVouches(vouches);
  const externalEntries = externalWorkEntries(workEntries);
  const activeDayCount = activeDays(workEntries, now);
  const marketMetric = hasMarketMetric(narrativeEntries, metrics);
  const githubStats = builder.githubStats;

  const hasProduct =
    inspectableProjects.length > 0 || evidenceMilestones.length > 0;

  const signals = {
    artifact: roundSignal(
      Math.min(1, inspectableProjects.length / 1) +
        Math.min(0.35, evidenceMilestones.length * 0.12),
    ),
    usage: roundSignal(
      Math.min(0.45, completed.length * 0.2) +
        Math.min(0.35, externalEntries.length * 0.08) +
        (marketMetric ? 0.3 : 0),
    ),
    iteration: roundSignal(
      Math.min(0.45, narrativeEntries.length / 5) +
        Math.min(0.35, activeDayCount / 14) +
        Math.min(0.2, projects.filter((p) => p.lastActiveAt).length * 0.08),
    ),
    userProof: roundSignal(
      Math.min(0.65, completed.length / 3) +
        Math.min(0.35, externalEntries.length * 0.08),
    ),
    marketPull: roundSignal(
      (marketMetric ? 0.5 : 0) +
        Math.min(
          0.3,
          completed.filter((v) => v.outcome?.trim()).length * 0.15,
        ) +
        Math.min(0.2, externalEntries.length * 0.04),
    ),
    credibility: roundSignal(
      Math.min(0.35, completed.length / 3) +
        Math.min(0.25, evidenceMilestones.length / 5) +
        (publicProjects.length > 0 ? 0.2 : 0) +
        (githubStats && githubStats.repoCount > 0 ? 0.2 : 0),
    ),
    momentum: roundSignal(
      Math.min(0.7, activeDayCount / 14) +
        Math.min(0.3, narrativeEntries.length / 5),
    ),
  };

  const traction = Math.max(
    signals.marketPull,
    (signals.usage + signals.iteration + signals.credibility) / 3,
  );
  const leverage = Math.max(
    builder.openTo?.includes("mentoring") ? 0.7 : 0,
    builder.openTo?.includes("collab") && completed.length >= 2 ? 0.7 : 0,
    githubStats && githubStats.totalStars + githubStats.totalForks >= 10
      ? 0.75
      : 0,
  );
  const stage = deriveStage({
    hasProduct,
    usage: signals.usage,
    signal: Math.max(signals.marketPull, signals.credibility),
    traction,
    leverage,
  });

  const evidence: string[] = [];
  if (inspectableProjects.length > 0) {
    evidence.push(`${inspectableProjects.length} inspectable work source`);
  }
  if (evidenceMilestones.length > 0) {
    evidence.push(`${evidenceMilestones.length} evidence-backed milestone`);
  }
  if (completed.length > 0) {
    evidence.push(`${completed.length} completed vouch`);
  }
  if (externalEntries.length > 0) {
    evidence.push(`${externalEntries.length} external work entry`);
  }
  if (marketMetric) {
    evidence.push("metric or market-facing signal");
  }

  const gaps: string[] = [];
  if (!hasProduct) {
    gaps.push(
      "Add one inspectable work source: demo, repo, prototype, workflow, or source-backed service.",
    );
  }
  if (signals.usage < 0.4) {
    gaps.push(
      "Get one person outside the project to use, test, or vouch for the work.",
    );
  }
  if (signals.iteration < 0.5) {
    gaps.push("Log what changed after real feedback or usage.");
  }
  if (signals.marketPull < 0.4) {
    gaps.push(
      "Add a concrete value signal: waitlist, order, customer quote, revenue, review, or repeated usage.",
    );
  }

  const nextBestAction =
    gaps[0] ??
    "Package the strongest evidence into a public milestone and link it from the profile.";

  return {
    stage,
    stageName: stageName(stage),
    hasProduct,
    confidence: confidence({
      evidenceLinked:
        evidenceMilestones.length > 0 || inspectableProjects.length > 0,
      thirdParty: completed.length > 0,
      verifiedMetric: marketMetric && externalEntries.length > 0,
    }),
    signals,
    evidence,
    gaps: gaps.slice(0, 3),
    nextBestAction,
  };
}
