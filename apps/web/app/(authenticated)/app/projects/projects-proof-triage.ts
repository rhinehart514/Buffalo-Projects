import { scoreProjectDensity } from "@buffalo/density";

import { getProjectDomainDiagnostic } from "@/lib/projectTemplates";
import type { Project } from "@/types/domain";

type ProjectFilterKey =
  | "all"
  | "ready"
  | "needs-evidence"
  | "private-risk"
  | "recent"
  | "draft";
type ProofStatus = "active" | "shipped" | "archived";
type ProjectProofFilterStatus = Exclude<ProjectFilterKey, "all" | "recent">;
type ProofBadgeVariant =
  | "secondary"
  | "info"
  | "success"
  | "warning"
  | "destructive";

function hasEvidence(project: Project) {
  return Boolean(
    project.projectUrl ||
    project.githubRepoUrl ||
    project.coverImageUrl ||
    project.evidenceBindings?.githubRepo ||
    project.evidenceBindings?.customUrls?.length,
  );
}

function hasProofClaim(project: Project) {
  return Boolean(
    project.proofStatements?.some((statement) => statement.trim().length > 0),
  );
}

function hasRoleOrSkill(project: Project) {
  return Boolean(
    project.builderRole ||
    project.primarySkills?.length ||
    project.skillEvidence?.length,
  );
}

function isShareable(project: Project) {
  return project.privacy === "public" || project.privacy === "link";
}

/**
 * A project's WORK is live when it is public, OR shared by link with a real
 * live URL — the work runs even if the record isn't publicly listed. This is
 * the "Live" vs "Draft" *work* axis, deliberately distinct from the *publish*
 * axis ("Public" vs not): a link+URL project is live work that is not yet
 * public. Use this for live/draft work status only, never for visibility
 * labels (see `visibilityBadge`, which describes the separate sharing axis).
 */
export function isProjectLive(project: Project): boolean {
  return (
    project.privacy === "public" ||
    (project.privacy === "link" && Boolean(project.projectUrl))
  );
}

export function proofReadinessOf(project: Project): {
  status: ProofStatus;
  score: number;
  label: string;
  variant: ProofBadgeVariant;
  missing: string[];
  nextAction: string;
  densityReport: ReturnType<typeof scoreProjectDensity>;
} {
  const densityReport = scoreProjectDensity(project);
  const domainDiagnostic = getProjectDomainDiagnostic(project);
  const checks = [
    {
      label: "summary",
      passed: Boolean(project.description?.trim()),
      nextAction: "Add a one-sentence summary.",
    },
    {
      label: "evidence",
      passed: hasEvidence(project),
      nextAction: "Attach a repo, live URL, screenshot, or source link.",
    },
    ...(domainDiagnostic
      ? [
          {
            label: domainDiagnostic.label.toLowerCase(),
            passed: domainDiagnostic.passed,
            nextAction: domainDiagnostic.nextAction,
          },
        ]
      : []),
    {
      label: "work signal",
      passed: hasProofClaim(project),
      nextAction: "Add one statement about what the work demonstrates.",
    },
    {
      label: "role or skills",
      passed: hasRoleOrSkill(project),
      nextAction: "Add your role or the skills this project shows.",
    },
    {
      label: "shareable link",
      passed: isShareable(project),
      nextAction: "Set visibility to public or link-only before sending.",
    },
  ];
  const passedCount = checks.filter((check) => check.passed).length;
  const score = Math.round((passedCount / checks.length) * 100);
  const missingChecks = checks.filter((check) => !check.passed);
  const shareable = isShareable(project);

  if (shareable && score >= 80) {
    return {
      status: "shipped",
      score,
      label: "Ready to send",
      variant: "success",
      missing: [],
      nextAction: "Send the strongest link or request one vouch.",
      densityReport,
    };
  }

  if (!shareable) {
    return {
      status: "archived",
      score,
      label: "Draft",
      variant: "secondary",
      missing: missingChecks.map((check) => check.label),
      nextAction:
        missingChecks[0]?.nextAction ??
        "Set visibility to public or link-only before sending.",
      densityReport,
    };
  }

  if (score >= 60) {
    return {
      status: "active",
      score,
      label: "Almost ready",
      variant: "warning",
      missing: missingChecks.map((check) => check.label),
      nextAction:
        missingChecks[0]?.nextAction ?? "Add one more source before use.",
      densityReport,
    };
  }

  return {
    status: "active",
    score,
    label: "Needs sources",
    variant: "destructive",
    missing: missingChecks.map((check) => check.label),
    nextAction:
      missingChecks[0]?.nextAction ??
      "Add one inspectable source before sending.",
    densityReport,
  };
}

export function visibilityBadge(project: Project): {
  label: string;
  variant: ProofBadgeVariant;
} {
  if (project.privacy === "public") {
    return { label: "Public", variant: "success" };
  }
  if (project.privacy === "link") {
    return { label: "Link-only", variant: "info" };
  }
  if (project.privacy === "encrypted") {
    return { label: "Encrypted", variant: "warning" };
  }
  return { label: "Private draft", variant: "secondary" };
}

export function filterStatusOf(project: Project): ProjectProofFilterStatus {
  const readiness = proofReadinessOf(project);
  if (project.privacy === "private" || project.privacy === "encrypted") {
    return readiness.score >= 60 ? "private-risk" : "draft";
  }
  if (readiness.status === "shipped") {
    return "ready";
  }
  if (readiness.status === "archived") {
    return "draft";
  }
  return "needs-evidence";
}

function dateToTime(d: Date | string | undefined | null): number {
  if (!d) {
    return 0;
  }
  const date = d instanceof Date ? d : new Date(d);
  if (isNaN(date.getTime())) {
    return 0;
  }
  return date.getTime();
}

export function isRecentlyUpdated(
  project: Project,
  now: number = Date.now(),
): boolean {
  const time = dateToTime(project.lastActiveAt);
  if (time === 0) {
    return false;
  }
  return now - time <= 14 * 24 * 60 * 60 * 1000;
}

/**
 * Maps a project's proof status to a {@link StatusTag} tone + label.
 * (Was `projectStatusPill` → `StatusPill`; StatusPill is deleted and
 * the vocabulary is now `TelemetryTone`, see PRIMITIVES.md §2.)
 */
export function projectStatusTone(status: ProofStatus) {
  if (status === "shipped") {
    return { tone: "live" as const, label: "Ready" };
  }
  if (status === "archived") {
    return { tone: "idle" as const, label: "Draft" };
  }
  return { tone: "building" as const, label: "Needs sources" };
}
