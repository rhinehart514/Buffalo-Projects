/**
 * Page Strength scoring.
 *
 * Measures how "complete" a builder's project page is.
 * Returns a 0-100 score, a breakdown of what's done,
 * and a suggested next action.
 *
 * Weights:
 * - has project (20%)
 * - has work entries (15%)
 * - has photo evidence (10%)
 * - has bio (10%)
 * - has metric (10%)
 * - has vouch (15%)
 * - is public (10%)
 * - has github (10%)
 */

import type {
  Builder,
  Project,
  WeeklyMilestone,
  WorkEntry,
  Vouch,
} from "@/types/accelerator";

export interface PageStrengthResult {
  score: number;
  nextAction: string;
  breakdown: {
    hasProject: boolean;
    hasWorkEntries: boolean;
    hasPhoto: boolean;
    hasBio: boolean;
    hasMetric: boolean;
    hasVouch: boolean;
    isPublic: boolean;
    hasGithub: boolean;
  };
}

export function calculatePageStrength(
  builder: Builder,
  projects: Project[],
  milestones: WeeklyMilestone[],
  vouches?: Vouch[],
  workEntries?: WorkEntry[],
): PageStrengthResult {
  const hasProject = (projects ?? []).length > 0 || !!builder.projectTitle;
  const hasWorkEntries =
    (workEntries?.length ?? 0) > 0 || milestones.length > 0;
  const hasPhoto = milestones.some((m) => m.photos && m.photos.length > 0);
  const hasBio = !!(builder.bio || builder.oneLiner);
  const hasMetric =
    projects.some((p) => p.metricLabel && p.metricValue) ||
    !!(builder.metricLabel && builder.metricValue);
  const hasVouch = (vouches?.length ?? 0) > 0;
  const isPublic =
    builder.privacy === "public" || builder.profilePublic === true;
  const hasGithub = !!builder.githubStats?.syncedAt;

  const breakdown = {
    hasProject,
    hasWorkEntries,
    hasPhoto,
    hasBio,
    hasMetric,
    hasVouch,
    isPublic,
    hasGithub,
  };

  // Weighted score (adds to 100)
  let score = 0;
  if (hasProject) {
    score += 20;
  }
  if (hasWorkEntries) {
    score += 15;
  }
  if (hasPhoto) {
    score += 10;
  }
  if (hasBio) {
    score += 10;
  }
  if (hasMetric) {
    score += 10;
  }
  if (hasVouch) {
    score += 15;
  }
  if (isPublic) {
    score += 10;
  }
  if (hasGithub) {
    score += 10;
  }

  // Determine next action — pick the highest-value missing item
  let nextAction = "Your page is complete!";
  if (!hasProject) {
    nextAction = "Add your first project";
  } else if (!hasWorkEntries) {
    nextAction = "Connect GitHub or add a work entry";
  } else if (!hasGithub) {
    nextAction = "Connect GitHub to show your work";
  } else if (!hasBio) {
    nextAction = "Add a one-liner or bio";
  } else if (!hasPhoto) {
    nextAction = "Add a photo to a milestone";
  } else if (!hasMetric) {
    nextAction = "Add an impact metric";
  } else if (!hasVouch) {
    nextAction = "Request a vouch from someone";
  } else if (!isPublic) {
    nextAction = "Make your page public";
  }

  return { score, nextAction, breakdown };
}
