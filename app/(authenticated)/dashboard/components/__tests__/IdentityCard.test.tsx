import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { IdentityCard } from "../IdentityCard";
import type { Builder, WeeklyMilestone, Week } from "@/types/accelerator";

// ── Helpers ──────────────────────────────────────────────────────────
function makeBuilder(overrides: Partial<Builder> = {}): Builder {
  return {
    uid: "test-uid",
    name: "Test Builder",
    handle: "test-builder",
    email: "test@example.com",
    track: "builder",
    role: "builder",
    mode: "solo",
    tags: [],
    projectTitle: "",
    projectDescription: "",
    profilePublic: true,
    createdAt: new Date(),
    lastActiveAt: new Date(),
    currentWeek: 1,
    ...overrides,
  };
}

function makeMilestone(week: Week): WeeklyMilestone {
  return {
    id: `test_week${week}`,
    builderId: "test-uid",
    podId: "pod-1",
    week,
    shipped: `Week ${week} deliverable`,
    learned: "Learned something",
    next: "Next step",
    comments: [],
    submittedAt: new Date(),
  };
}

// =====================================================================
// Rendering variants
// =====================================================================
describe("IdentityCard", () => {
  describe("rendering", () => {
    it("renders builder with name and track", () => {
      render(
        <IdentityCard
          builder={makeBuilder({ mode: "solo" })}
          milestones={[]}
          displayName="Alice Solo"
        />,
      );

      expect(screen.getByText("Alice Solo")).toBeInTheDocument();
      // "Builder" appears as both track label and status
      expect(screen.getAllByText("Builder").length).toBeGreaterThanOrEqual(1);
    });

    it("renders cohort builder with cohort as status", () => {
      render(
        <IdentityCard
          builder={makeBuilder({
            mode: "cohort",
            currentWeek: 3,
            cohort: "spring-2026",
          })}
          milestones={[makeMilestone(1)]}
          displayName="Bob Cohort"
        />,
      );

      expect(screen.getByText("Bob Cohort")).toBeInTheDocument();
      // Cohort name shown as status text (not "Week X of 5")
      expect(screen.getAllByText("spring-2026").length).toBeGreaterThanOrEqual(
        1,
      );
    });

    it("renders impact builder track label", () => {
      render(
        <IdentityCard
          builder={makeBuilder({ track: "operator" })}
          milestones={[]}
          displayName="Charlie Ops"
        />,
      );

      expect(screen.getByText("Impact Builder")).toBeInTheDocument();
    });
  });

  // ===================================================================
  // Progress bar
  // ===================================================================
  describe("progress bar", () => {
    it("shows 0% progress with 0 milestones", () => {
      render(
        <IdentityCard
          builder={makeBuilder()}
          milestones={[]}
          displayName="Empty"
        />,
      );

      const progressBar = screen.getByRole("progressbar");
      expect(progressBar).toBeInTheDocument();
      const inner = progressBar.querySelector("div");
      expect(inner).toHaveStyle({ width: "0%" });
    });

    it("shows 60% progress with 3 milestones", () => {
      render(
        <IdentityCard
          builder={makeBuilder()}
          milestones={[makeMilestone(1), makeMilestone(2), makeMilestone(3)]}
          displayName="Progress"
        />,
      );

      const progressBar = screen.getByRole("progressbar");
      const inner = progressBar.querySelector("div");
      expect(inner).toHaveStyle({ width: "60%" });
    });

    it("caps at 100% with 5+ milestones", () => {
      const milestones = [1, 2, 3, 4, 5].map((w) => makeMilestone(w as Week));
      render(
        <IdentityCard
          builder={makeBuilder()}
          milestones={milestones}
          displayName="Full"
        />,
      );

      const progressBar = screen.getByRole("progressbar");
      const inner = progressBar.querySelector("div");
      expect(inner).toHaveStyle({ width: "100%" });
    });

    it("uses emerald color when complete", () => {
      const milestones = [1, 2, 3, 4, 5].map((w) => makeMilestone(w as Week));
      render(
        <IdentityCard
          builder={makeBuilder({ status: "completed" })}
          milestones={milestones}
          displayName="Complete"
        />,
      );

      const progressBar = screen.getByRole("progressbar");
      const inner = progressBar.querySelector("div");
      expect(inner?.className).toContain("bg-success");
    });

    it("uses blue color when in progress", () => {
      render(
        <IdentityCard
          builder={makeBuilder()}
          milestones={[makeMilestone(1)]}
          displayName="InProgress"
        />,
      );

      const progressBar = screen.getByRole("progressbar");
      const inner = progressBar.querySelector("div");
      expect(inner?.className).toContain("bg-primary");
    });
  });

  // ===================================================================
  // Streak computation
  // ===================================================================
  describe("streak display", () => {
    it("does not show streak badge with 0 milestones", () => {
      render(
        <IdentityCard
          builder={makeBuilder()}
          milestones={[]}
          displayName="EmptyBuilder"
        />,
      );

      expect(screen.queryByText(/\d+-week streak/)).not.toBeInTheDocument();
    });

    it("does not show streak badge with 1 milestone (streak=1)", () => {
      render(
        <IdentityCard
          builder={makeBuilder()}
          milestones={[makeMilestone(1)]}
          displayName="OneWeek"
        />,
      );

      expect(screen.queryByText(/streak/i)).not.toBeInTheDocument();
    });

    it("shows streak badge for consecutive weeks (streak > 1)", () => {
      render(
        <IdentityCard
          builder={makeBuilder()}
          milestones={[makeMilestone(1), makeMilestone(2), makeMilestone(3)]}
          displayName="Streaker"
        />,
      );

      expect(screen.getByText("3-week streak")).toBeInTheDocument();
    });

    it("computes streak correctly with a gap", () => {
      // Weeks 1, 3, 4 — streak should be 2 (from 3 to 4)
      render(
        <IdentityCard
          builder={makeBuilder()}
          milestones={[makeMilestone(1), makeMilestone(3), makeMilestone(4)]}
          displayName="GapStreak"
        />,
      );

      expect(screen.getByText("2-week streak")).toBeInTheDocument();
    });
  });

  // ===================================================================
  // Motivation text
  // ===================================================================
  describe("motivation text", () => {
    it("shows first milestone prompt when empty", () => {
      render(
        <IdentityCard
          builder={makeBuilder()}
          milestones={[]}
          displayName="Empty"
        />,
      );

      expect(
        screen.getByText("Submit your first milestone to get started"),
      ).toBeInTheDocument();
    });

    it("shows shipped count for in-progress builder", () => {
      render(
        <IdentityCard
          builder={makeBuilder()}
          milestones={[makeMilestone(1), makeMilestone(2)]}
          displayName="Progress"
        />,
      );

      expect(screen.getByText("2 milestones shipped")).toBeInTheDocument();
    });

    it("uses singular 'milestone' for 1 shipped", () => {
      render(
        <IdentityCard
          builder={makeBuilder()}
          milestones={[makeMilestone(1)]}
          displayName="OneShipped"
        />,
      );

      expect(screen.getByText("1 milestone shipped")).toBeInTheDocument();
    });

    it("shows milestone count for completed builder", () => {
      const milestones = [1, 2, 3, 4, 5].map((w) => makeMilestone(w as Week));
      render(
        <IdentityCard
          builder={makeBuilder()}
          milestones={milestones}
          displayName="Done"
        />,
      );

      expect(screen.getByText("5 milestones shipped")).toBeInTheDocument();
    });
  });

  // ===================================================================
  // Milestone count badge
  // ===================================================================
  describe("milestone count badge", () => {
    it("does not show badge when no milestones", () => {
      render(
        <IdentityCard
          builder={makeBuilder()}
          milestones={[]}
          displayName="NoBadge"
        />,
      );

      // No milestone badge should appear at all
      expect(screen.queryByText(/milestone/)).toBeInTheDocument(); // motivation text has "milestone"
      expect(screen.queryByText("✓ Complete")).not.toBeInTheDocument();
    });

    it("shows milestone count badge for partial progress", () => {
      render(
        <IdentityCard
          builder={makeBuilder()}
          milestones={[makeMilestone(1), makeMilestone(2)]}
          displayName="Partial"
        />,
      );

      expect(screen.getByText("2 milestones")).toBeInTheDocument();
    });

    it("shows milestone count badge when all milestones done", () => {
      const milestones = [1, 2, 3, 4, 5].map((w) => makeMilestone(w as Week));
      render(
        <IdentityCard
          builder={makeBuilder()}
          milestones={milestones}
          displayName="AllDone"
        />,
      );

      expect(screen.getByText("5 milestones")).toBeInTheDocument();
    });
  });

  // ===================================================================
  // Cohort badge
  // ===================================================================
  describe("cohort badge", () => {
    it("shows cohort badge when builder has cohort", () => {
      render(
        <IdentityCard
          builder={makeBuilder({ cohort: "spring-2026" })}
          milestones={[]}
          displayName="CohortBadge"
        />,
      );

      // Cohort appears in both the status line and the badge
      expect(screen.getAllByText("spring-2026").length).toBeGreaterThanOrEqual(
        1,
      );
    });

    it("does not show cohort badge when no cohort", () => {
      render(
        <IdentityCard
          builder={makeBuilder({ cohort: undefined })}
          milestones={[]}
          displayName="NoCohort"
        />,
      );

      expect(screen.queryByText("spring-2026")).not.toBeInTheDocument();
    });
  });
});
