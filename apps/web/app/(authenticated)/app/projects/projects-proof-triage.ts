import { scoreProjectDensity } from "@buffalo/density";

import { getProjectDomainDiagnostic } from "@/lib/projectTemplates";
import type { Project } from "@/types/accelerator";

export type ProjectFilterKey =
  | "all"
  | "ready"
  | "needs-evidence"
  | "private-risk"
  | "recent"
  | "draft";
export type ProofStatus = "active" | "shipped" | "archived";
export type ProjectProofFilterStatus = Exclude<
  ProjectFilterKey,
  "all" | "recent"
>;
export type ProofBadgeVariant =
  | "secondary"
  | "info"
  | "success"
  | "warning"
  | "destructive";

export const PROJECT_FILTERS: { key: ProjectFilterKey; label: string }[] = [
  { key: "all", label: "All" },
  { key: "ready", label: "Ready" },
  { key: "needs-evidence", label: "Needs evidence" },
  { key: "private-risk", label: "Private risk" },
  { key: "recent", label: "Recently updated" },
  { key: "draft", label: "Drafts" },
];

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
      label: "project claim",
      passed: hasProofClaim(project),
      nextAction: "Add the what-this-shows statement.",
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
        missingChecks[0]?.nextAction ??
        "Add one more evidence item before use.",
      densityReport,
    };
  }

  return {
    status: "active",
    score,
    label: "Needs evidence",
    variant: "destructive",
    missing: missingChecks.map((check) => check.label),
    nextAction:
      missingChecks[0]?.nextAction ??
      "Add one inspectable evidence item before sending.",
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

export function dateToTime(d: Date | string | undefined | null): number {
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

export function lastActiveText(d: Date | string | undefined | null): string {
  const time = dateToTime(d);
  if (time === 0) {
    return "No activity yet";
  }
  const diff = Date.now() - time;
  const hours = Math.floor(diff / 3600000);
  if (hours < 1) {
    return "Active just now";
  }
  if (hours < 24) {
    return `Active ${hours}h ago`;
  }
  const days = Math.floor(hours / 24);
  if (days === 1) {
    return "Last logged 1 day ago";
  }
  return `Last logged ${days} days ago`;
}

export function projectStatusPill(status: ProofStatus) {
  if (status === "shipped") {
    return { status: "live" as const, label: "Ready" };
  }
  if (status === "archived") {
    return { status: "archived" as const, label: "Draft" };
  }
  return { status: "building" as const, label: "Needs evidence" };
}
