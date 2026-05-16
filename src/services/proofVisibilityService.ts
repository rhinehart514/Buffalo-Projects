import type {
  Builder,
  Project,
  ProofVisibilitySummary,
  Vouch,
  WorkEntry,
} from "@/types/accelerator";

function timeOf(value: Date | string | undefined | null): number {
  if (!value) {
    return 0;
  }
  const date = value instanceof Date ? value : new Date(value);
  if (typeof value === "object" && "toDate" in value) {
    const converted = (value as { toDate: () => Date }).toDate();
    return converted.getTime();
  }
  return Number.isNaN(date.getTime()) ? 0 : date.getTime();
}

function latestDate(values: Array<Date | string | undefined | null>) {
  const latest = Math.max(0, ...values.map(timeOf));
  return latest > 0 ? new Date(latest) : undefined;
}

function isPublicProject(project: Project) {
  return project.privacy === "public";
}

function hasVisibleProjectScope(
  projectId: string | undefined,
  visibleProjectIds: Set<string>,
) {
  return !projectId || visibleProjectIds.has(projectId);
}

function completedVouch(vouch: Vouch) {
  return Boolean(vouch.completedAt && vouch.text?.trim());
}

function readinessLabel(args: {
  projectCount: number;
  updateCount: number;
  vouchCount: number;
}) {
  if (args.projectCount > 0 && args.updateCount > 0 && args.vouchCount > 0) {
    return "Review-ready";
  }
  if (args.projectCount > 0 && args.updateCount > 0) {
    return "In motion";
  }
  if (args.projectCount > 0) {
    return "Project started";
  }
  return "Getting started";
}

function featuredReason(args: {
  projectCount: number;
  updateCount: number;
  vouchCount: number;
}) {
  if (args.vouchCount > 0) {
    return "Has outside validation";
  }
  if (args.updateCount > 0) {
    return "Shows dated progress";
  }
  if (args.projectCount > 1) {
    return "Multiple public projects";
  }
  if (args.projectCount === 1) {
    return "One public project is inspectable";
  }
  return "Add one project to become visible";
}

export function buildProofVisibilitySummary(args: {
  builder: Builder;
  projects: Project[];
  workEntries: WorkEntry[];
  vouches: Vouch[];
}): ProofVisibilitySummary {
  const publicProjects = args.projects.filter(isPublicProject);
  const publicProjectIds = new Set(publicProjects.map((project) => project.id));
  const publicEntries = args.workEntries.filter(
    (entry) =>
      entry.visibility !== "private" &&
      hasVisibleProjectScope(entry.projectId, publicProjectIds),
  );
  const completedVouches = args.vouches.filter(
    (vouch) =>
      completedVouch(vouch) &&
      hasVisibleProjectScope(vouch.projectId, publicProjectIds),
  );
  const counts = {
    projectCount: publicProjects.length,
    updateCount: publicEntries.length,
    vouchCount: completedVouches.length,
  };

  return {
    handle: args.builder.handle,
    name: args.builder.name,
    oneLiner: args.builder.oneLiner,
    avatarUrl: args.builder.avatarUrl,
    ...counts,
    readinessLabel: readinessLabel(counts),
    featuredReason: featuredReason(counts),
    latestActivityAt: latestDate([
      args.builder.lastActiveAt,
      ...publicProjects.map((project) => project.lastActiveAt),
      ...publicEntries.map((entry) => entry.occurredAt ?? entry.createdAt),
      ...completedVouches.map((vouch) => vouch.completedAt),
    ]),
  };
}
