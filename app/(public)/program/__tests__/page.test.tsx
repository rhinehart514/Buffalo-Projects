import { render, screen, fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import {
  COHORT,
  COHORT_START_LABEL,
  COHORT_START_SHORT,
} from "@/constants/cohort";

// Mock framer-motion: render motion components as plain divs
vi.mock("framer-motion", () => {
  const React = require("react");
  const motion = new Proxy(
    {},
    {
      get: (_target: unknown, prop: string) => {
        return React.forwardRef(
          (props: Record<string, unknown>, ref: unknown) => {
            const {
              variants: _variants,
              initial: _initial,
              animate: _animate,
              whileHover: _whileHover,
              whileTap: _whileTap,
              whileInView: _whileInView,
              exit: _exit,
              transition: _transition,
              ...rest
            } = props;
            return React.createElement(prop, { ...rest, ref });
          },
        );
      },
    },
  );
  return {
    m: motion,
    motion,
    AnimatePresence: ({ children }: { children: React.ReactNode }) => children,
  };
});

import ProgramPage from "../page";

describe("ProgramPage", () => {
  // ─── Basic Rendering ─────────────────────────────────────────────

  it("renders both tracks", () => {
    render(<ProgramPage />);

    expect(screen.getByText("Ship a product")).toBeInTheDocument();
    expect(screen.getByText("Solve a real problem")).toBeInTheDocument();
    expect(screen.getByText("Builder Track")).toBeInTheDocument();
    expect(screen.getByText("Operator Track")).toBeInTheDocument();
  });

  // ─── Track Switcher ──────────────────────────────────────────────

  it("switches curriculum when operator track is selected", () => {
    render(<ProgramPage />);

    // Default is builder track — verify builder week 1 content
    expect(
      screen.getByText("Orientation + Problem Selection"),
    ).toBeInTheDocument();

    // Click the Operator track card
    fireEvent.click(screen.getByText("Solve a real problem"));

    // Operator week 1 content should now be visible
    expect(
      screen.getByText("Orientation + Operator Toolkit"),
    ).toBeInTheDocument();
  });

  it("toggles track via the 'Switch to operator' link in curriculum section", () => {
    render(<ProgramPage />);

    // Initially shows builder curriculum
    expect(screen.getByText("Builder curriculum")).toBeInTheDocument();

    // Click the switch link
    fireEvent.click(screen.getByText(/Switch to operator/));

    // Now shows operator curriculum
    expect(screen.getByText("Operator curriculum")).toBeInTheDocument();
  });

  // ─── Accordion Expand/Collapse ────────────────────────────────────

  it("expands and collapses week accordion", () => {
    render(<ProgramPage />);

    // Helper to find a curriculum week button by its "Week N" text
    const getWeekButton = (n: number) => {
      const buttons = screen.getAllByRole("button", {
        name: new RegExp(`Week ${n}`),
      });
      // Filter to only buttons with aria-expanded (the accordion buttons)
      return buttons.find((b) => b.hasAttribute("aria-expanded"))!;
    };

    // Week 1 starts expanded (default expandedWeek is 1)
    expect(getWeekButton(1)).toHaveAttribute("aria-expanded", "true");
    expect(getWeekButton(2)).toHaveAttribute("aria-expanded", "false");

    // Click week 2 to expand it
    fireEvent.click(getWeekButton(2));
    // Re-query after state change
    expect(getWeekButton(2)).toHaveAttribute("aria-expanded", "true");
    expect(getWeekButton(1)).toHaveAttribute("aria-expanded", "false");

    // Click week 2 again to collapse it
    fireEvent.click(getWeekButton(2));
    expect(getWeekButton(2)).toHaveAttribute("aria-expanded", "false");
  });

  // ─── Program Details Grid ────────────────────────────────────────

  it("renders program details grid with key info", () => {
    render(<ProgramPage />);

    expect(screen.getByText("Starts")).toBeInTheDocument();
    expect(screen.getByText("Cost")).toBeInTheDocument();
    expect(screen.getByText("Duration")).toBeInTheDocument();
    expect(screen.getByText("Format")).toBeInTheDocument();
    expect(screen.getByText("Time")).toBeInTheDocument();

    // Check values
    expect(screen.getByText("Free")).toBeInTheDocument();
    expect(screen.getByText("5 weeks")).toBeInTheDocument();
    expect(screen.getByText("Hybrid")).toBeInTheDocument();
    expect(screen.getByText("3-5 hrs/wk")).toBeInTheDocument();
  });

  // ─── Cohort Dates From Config ────────────────────────────────────

  it("renders cohort dates from config, not hardcoded", () => {
    render(<ProgramPage />);

    // The hero uses COHORT_START_LABEL
    expect(
      screen.getByText(new RegExp(`starts ${COHORT_START_LABEL}`)),
    ).toBeInTheDocument();

    // The details grid uses COHORT_START_SHORT
    expect(screen.getByText(COHORT_START_SHORT)).toBeInTheDocument();

    // Cohort name appears (multiple places on the page)
    const cohortNameMatches = screen.getAllByText(new RegExp(COHORT.name));
    expect(cohortNameMatches.length).toBeGreaterThan(0);
  });

  // ─── How It Works Section ────────────────────────────────────────

  it("renders all how-it-works layers", () => {
    render(<ProgramPage />);

    expect(screen.getByText("Weekly Sessions")).toBeInTheDocument();
    expect(screen.getByText("Pods")).toBeInTheDocument();
    expect(screen.getByText("Office Hours")).toBeInTheDocument();
    expect(screen.getByText("Mentors")).toBeInTheDocument();
  });

  // ─── CTA Links ──────────────────────────────────────────────────

  it("renders apply and signup CTAs", () => {
    render(<ProgramPage />);

    const proofPageLinks = screen.getAllByRole("link", {
      name: /Start your project page/,
    });
    expect(proofPageLinks.length).toBeGreaterThan(0);

    expect(
      screen.getByRole("link", { name: /create an account first/i }),
    ).toBeInTheDocument();
  });
});
