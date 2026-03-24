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
    it("renders solo builder correctly", () => {
      render(
        <IdentityCard
          builder={makeBuilder({ mode: "solo" })}
          milestones={[]}
          displayName="Alice Solo"
        />,
      );

      expect(screen.getByText("Alice Solo")).toBeInTheDocument();
      expect(screen.getByText("Startup Builder")).toBeInTheDocument();
      expect(screen.getByText("Solo Builder")).toBeInTheDocument();
    });

    it("renders cohort builder with week info", () => {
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
      expect(screen.getByText("Week 3 of 5")).toBeInTheDocument();
      expect(screen.getByText("spring-2026")).toBeInTheDocument();
    });

    it("renders operator track label", () => {
      render(
        <IdentityCard
          builder={makeBuilder({ track: "operator" })}
          milestones={[]}
          displayName="Charlie Ops"
        />,
      );

      expect(screen.getByText("Operator Builder")).toBeInTheDocument();
    });

    it("renders completed builder status", () => {
      render(
        <IdentityCard
          builder={makeBuilder({ status: "completed" })}
          milestones={[
            makeMilestone(1),
            makeMilestone(2),
            makeMilestone(3),
            makeMilestone(4),
            makeMilestone(5),
          ]}
          displayName="Done Diana"
        />,
      );

      expect(screen.getByText("Complete")).toBeInTheDocument();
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

    it("shows shipped count for solo in-progress builder", () => {
      render(
        <IdentityCard
          builder={makeBuilder({ mode: "solo" })}
          milestones={[makeMilestone(1), makeMilestone(2)]}
          displayName="SoloProgress"
        />,
      );

      expect(screen.getByText("2 milestones shipped")).toBeInTheDocument();
    });

    it("uses singular 'milestone' for 1 shipped (solo)", () => {
      render(
        <IdentityCard
          builder={makeBuilder({ mode: "solo" })}
          milestones={[makeMilestone(1)]}
          displayName="SoloOne"
        />,
      );

      expect(screen.getByText("1 milestone shipped")).toBeInTheDocument();
    });

    it("shows 'shipped, N to go' for cohort in-progress", () => {
      render(
        <IdentityCard
          builder={makeBuilder({ mode: "cohort" })}
          milestones={[makeMilestone(1), makeMilestone(2)]}
          displayName="CohortProgress"
        />,
      );

      expect(screen.getByText("2 shipped, 3 to go")).toBeInTheDocument();
    });

    it("shows complete text for solo builder when done", () => {
      const milestones = [1, 2, 3, 4, 5].map((w) => makeMilestone(w as Week));
      render(
        <IdentityCard
          builder={makeBuilder({ mode: "solo" })}
          milestones={milestones}
          displayName="SoloDone"
        />,
      );

      expect(screen.getByText("5 milestones shipped")).toBeInTheDocument();
    });

    it("shows Demo Day ready for cohort builder when complete", () => {
      const milestones = [1, 2, 3, 4, 5].map((w) => makeMilestone(w as Week));
      render(
        <IdentityCard
          builder={makeBuilder({ mode: "cohort" })}
          milestones={milestones}
          displayName="CohortDone"
        />,
      );

      expect(
        screen.getByText("All 5 weeks complete — Demo Day ready"),
      ).toBeInTheDocument();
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

    it("shows complete check badge when all milestones done", () => {
      const milestones = [1, 2, 3, 4, 5].map((w) => makeMilestone(w as Week));
      render(
        <IdentityCard
          builder={makeBuilder()}
          milestones={milestones}
          displayName="AllDone"
        />,
      );

      // The actual text content includes the checkmark symbol
      const completeEl = screen.getByText((content) =>
        content.includes("Complete"),
      );
      expect(completeEl).toBeInTheDocument();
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

      expect(screen.getByText("spring-2026")).toBeInTheDocument();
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
