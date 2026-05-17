import { describe, expect, it } from "vitest";

import {
  computeBuilderDriftLevel,
  computeBuilderDriftWithSignals,
  cohortStartDateOrNow,
} from "@/services/cohortDrift";

const DAY_MS = 86_400_000;

describe("cohortDrift", () => {
  const cohortStart = new Date("2026-01-01T12:00:00Z");
  const nowMs = new Date("2026-01-15T12:00:00Z").getTime(); // 14 days later

  it("returns red when never active", () => {
    const level = computeBuilderDriftLevel({
      nowMs,
      lastActiveAt: null,
      publishedMilestoneThisWeek: true,
      publishedMilestoneLast2Weeks: true,
      hasEvidenceSources: true,
      cohortStartDate: cohortStart,
    });
    expect(level).toBe("red");
  });

  it("returns red when inactive 8+ days even with milestones", () => {
    const lastActive = new Date(nowMs - 8 * DAY_MS);
    const level = computeBuilderDriftLevel({
      nowMs,
      lastActiveAt: lastActive,
      publishedMilestoneThisWeek: true,
      publishedMilestoneLast2Weeks: true,
      hasEvidenceSources: true,
      cohortStartDate: cohortStart,
    });
    expect(level).toBe("red");
  });

  it("returns red without milestone in last 2 weeks", () => {
    const lastActive = new Date(nowMs - DAY_MS);
    const level = computeBuilderDriftLevel({
      nowMs,
      lastActiveAt: lastActive,
      publishedMilestoneThisWeek: false,
      publishedMilestoneLast2Weeks: false,
      hasEvidenceSources: true,
      cohortStartDate: cohortStart,
    });
    expect(level).toBe("red");
  });

  it("returns yellow when inactive 4–7 days but milestones OK", () => {
    const lastActive = new Date(nowMs - 5 * DAY_MS);
    const level = computeBuilderDriftLevel({
      nowMs,
      lastActiveAt: lastActive,
      publishedMilestoneThisWeek: true,
      publishedMilestoneLast2Weeks: true,
      hasEvidenceSources: true,
      cohortStartDate: cohortStart,
    });
    expect(level).toBe("yellow");
  });

  it("returns yellow without milestone this week but active recently", () => {
    const lastActive = new Date(nowMs - DAY_MS);
    const level = computeBuilderDriftLevel({
      nowMs,
      lastActiveAt: lastActive,
      publishedMilestoneThisWeek: false,
      publishedMilestoneLast2Weeks: true,
      hasEvidenceSources: true,
      cohortStartDate: cohortStart,
    });
    expect(level).toBe("yellow");
  });

  it("returns green when active <4d, milestones OK, evidence OK after cohort day 2", () => {
    const lastActive = new Date(nowMs - 2 * DAY_MS);
    const level = computeBuilderDriftLevel({
      nowMs,
      lastActiveAt: lastActive,
      publishedMilestoneThisWeek: true,
      publishedMilestoneLast2Weeks: true,
      hasEvidenceSources: true,
      cohortStartDate: cohortStart,
    });
    expect(level).toBe("green");
  });

  it("bumps green to yellow when cohort day 2+ and no evidence", () => {
    const lastActive = new Date(nowMs - 2 * DAY_MS);
    const level = computeBuilderDriftLevel({
      nowMs,
      lastActiveAt: lastActive,
      publishedMilestoneThisWeek: true,
      publishedMilestoneLast2Weeks: true,
      hasEvidenceSources: false,
      cohortStartDate: cohortStart,
    });
    expect(level).toBe("yellow");
  });

  it("does not apply evidence penalty before cohort day 2", () => {
    const start = new Date(nowMs - DAY_MS); // 1 day ago
    const lastActive = new Date(nowMs - 2 * DAY_MS);
    const level = computeBuilderDriftLevel({
      nowMs,
      lastActiveAt: lastActive,
      publishedMilestoneThisWeek: true,
      publishedMilestoneLast2Weeks: true,
      hasEvidenceSources: false,
      cohortStartDate: start,
    });
    expect(level).toBe("green");
  });

  it("does not downgrade red when evidence missing", () => {
    const lastActive = new Date(nowMs - 10 * DAY_MS);
    const level = computeBuilderDriftLevel({
      nowMs,
      lastActiveAt: lastActive,
      publishedMilestoneThisWeek: false,
      publishedMilestoneLast2Weeks: false,
      hasEvidenceSources: false,
      cohortStartDate: cohortStart,
    });
    expect(level).toBe("red");
  });

  it("includes evidence_sources_connected signal only after cohort day 2", () => {
    const startRecent = new Date(nowMs - DAY_MS);
    const { signals: early } = computeBuilderDriftWithSignals({
      nowMs,
      lastActiveAt: new Date(nowMs - DAY_MS),
      publishedMilestoneThisWeek: true,
      publishedMilestoneLast2Weeks: true,
      hasEvidenceSources: false,
      cohortStartDate: startRecent,
    });
    expect(early.some((s) => s.type === "evidence_sources_connected")).toBe(
      false,
    );

    const { signals: late } = computeBuilderDriftWithSignals({
      nowMs,
      lastActiveAt: new Date(nowMs - DAY_MS),
      publishedMilestoneThisWeek: true,
      publishedMilestoneLast2Weeks: true,
      hasEvidenceSources: false,
      cohortStartDate: cohortStart,
    });
    expect(late.some((s) => s.type === "evidence_sources_connected")).toBe(
      true,
    );
  });

  it("cohortStartDateOrNow falls back when field missing", () => {
    const d = cohortStartDateOrNow(undefined);
    expect(d).toBeInstanceOf(Date);
  });
});
