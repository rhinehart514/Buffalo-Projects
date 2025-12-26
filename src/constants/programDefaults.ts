/**
 * Default Program Configuration
 *
 * Standalone defaults for the Spring Builder Track.
 * These are generic and not affiliated with any external organization.
 *
 * @see /docs/architecture/STANDALONE_PROGRAMS.md
 */

import type {
  Program,
  Phase,
  Milestone,
  Rubric,
  RubricCriterion,
} from "@/types/programs";

// =============================================================================
// Spring Builder Track 2026
// =============================================================================

export const SPRING_BUILDER_PHASES: Phase[] = [
  {
    id: "readiness",
    programId: "spring-builder-2026",
    order: 1,
    name: "Readiness",
    description:
      "Get your deck and story tight. Focus on problem clarity, solution fit, and a compelling narrative.",
    startDate: "2026-01-06T00:00:00Z",
    endDate: "2026-02-14T23:59:59Z",
  },
  {
    id: "mock-pitch",
    programId: "spring-builder-2026",
    order: 2,
    name: "Mock Pitch",
    description:
      "Practice under pressure with real feedback. Get red-team questions you can't dodge and actionable next steps.",
    startDate: "2026-02-17T00:00:00Z",
    endDate: "2026-03-14T23:59:59Z",
  },
  {
    id: "continuation",
    programId: "spring-builder-2026",
    order: 3,
    name: "Continuation",
    description:
      "Keep building regardless of competition outcomes. Weekly updates, peer accountability, and visible progress.",
    startDate: "2026-03-17T00:00:00Z",
    endDate: "2026-04-30T23:59:59Z",
  },
];

export const SPRING_BUILDER_MILESTONES: Milestone[] = [
  {
    id: "deck-v1",
    programId: "spring-builder-2026",
    phaseId: "readiness",
    name: "Deck v1 Complete",
    description: "First complete version of your pitch deck (10-15 slides)",
    order: 1,
  },
  {
    id: "problem-validated",
    programId: "spring-builder-2026",
    phaseId: "readiness",
    name: "Problem Validated",
    description:
      "Conducted 10+ customer discovery interviews with documented insights",
    order: 2,
  },
  {
    id: "demo-usable",
    programId: "spring-builder-2026",
    phaseId: "readiness",
    name: "Demo Usable",
    description: "Working prototype or demo that can be shown to users",
    order: 3,
  },
  {
    id: "pricing-hypothesis",
    programId: "spring-builder-2026",
    phaseId: "readiness",
    name: "Pricing Hypothesis Documented",
    description: "Clear pricing model with rationale and validation plan",
    order: 4,
  },
  {
    id: "pitch-practiced",
    programId: "spring-builder-2026",
    phaseId: "mock-pitch",
    name: "Pitch Practiced",
    description: "Delivered pitch 3+ times with feedback incorporated",
    order: 5,
  },
  {
    id: "questions-answered",
    programId: "spring-builder-2026",
    phaseId: "mock-pitch",
    name: "Red-Team Questions Answered",
    description: "Prepared responses to tough questions from mock sessions",
    order: 6,
  },
  {
    id: "distribution-experiment",
    programId: "spring-builder-2026",
    phaseId: "continuation",
    name: "Distribution Experiment Shipped",
    description:
      "Tested at least one distribution channel with measurable results",
    order: 7,
  },
  {
    id: "weekly-updates",
    programId: "spring-builder-2026",
    phaseId: "continuation",
    name: "Weekly Updates Submitted",
    description: "Submitted 4+ weekly progress updates during continuation",
    order: 8,
  },
];

export const SPRING_BUILDER_PROGRAM: Omit<Program, "createdAt" | "updatedAt"> =
  {
    id: "spring-builder-2026",
    slug: "spring-builder-2026",
    name: "Spring Builder Track",
    tagline: "Jan – Apr 2026",
    description: `A 16-week program to get your project pitch-ready, practice under pressure, and continue building regardless of outcomes.

**Who it's for:**
- Builders working on any project type (startups, design, research, indie, open-source)
- Teams who want structured feedback before high-stakes moments
- Anyone who wants accountability to keep building

**What you'll get:**
- Structured milestones to track progress
- Mock pitch nights with real judges
- Detailed Pitch Reports with actionable feedback
- Continuation support after pitch season ends

**Aligned with common campus pitch season deadlines (Jan–Apr).**
Useful whether you're applying to competitions or not.`,
    status: "draft", // Will be "open" when ready
    startDate: "2026-01-06T00:00:00Z",
    endDate: "2026-04-30T23:59:59Z",
    enrollmentDeadline: "2026-01-20T23:59:59Z",
    capacity: undefined, // Unlimited for now
    phases: SPRING_BUILDER_PHASES,
    milestones: SPRING_BUILDER_MILESTONES,
  };

// =============================================================================
// Default Pitch Rubric
// =============================================================================

export const DEFAULT_RUBRIC_CRITERIA: RubricCriterion[] = [
  {
    id: "problem",
    name: "Problem Clarity",
    description:
      "How clearly is the problem articulated? Is there evidence of real pain?",
    weight: 8,
    scoreLevels: {
      1: "Problem not articulated or unclear",
      2: "Vague problem statement, no evidence",
      3: "Clear problem, but unclear severity or urgency",
      4: "Clear, validated problem with evidence",
      5: "Compelling, urgent problem with strong evidence",
    },
  },
  {
    id: "solution",
    name: "Solution Fit",
    description:
      "Does the solution directly address the problem? Is there differentiation?",
    weight: 7,
    scoreLevels: {
      1: "No clear solution presented",
      2: "Solution doesn't clearly address the problem",
      3: "Plausible solution, but unclear differentiation",
      4: "Strong solution with clear differentiation",
      5: "Elegant solution with defensible moat",
    },
  },
  {
    id: "market",
    name: "Market Understanding",
    description:
      "Is the market opportunity clear? Is there a realistic go-to-market strategy?",
    weight: 6,
    scoreLevels: {
      1: "No market analysis presented",
      2: "Generic market claims without specifics",
      3: "Basic market sizing with some specifics",
      4: "Specific market with clear beachhead strategy",
      5: "Deep market insight with compelling wedge strategy",
    },
  },
  {
    id: "traction",
    name: "Traction & Validation",
    description:
      "What evidence of progress exists? Are there meaningful signals?",
    weight: 8,
    scoreLevels: {
      1: "No traction or validation shown",
      2: "Vanity metrics only (followers, views)",
      3: "Early signals (waitlist, LOIs, pilots)",
      4: "Meaningful traction (revenue, active users)",
      5: "Strong validation with growth trajectory",
    },
  },
  {
    id: "team",
    name: "Team Credibility",
    description: "Does the team have the skills and experience to execute?",
    weight: 5,
    scoreLevels: {
      1: "Team not introduced or unclear",
      2: "Generic backgrounds, no clear fit",
      3: "Relevant experience to the problem",
      4: "Strong founder-market fit demonstrated",
      5: "Exceptional team with unfair advantage",
    },
  },
  {
    id: "ask",
    name: "Clear Ask",
    description: "Is the ask specific? Is it clear how resources will be used?",
    weight: 6,
    scoreLevels: {
      1: "No ask presented",
      2: "Vague ask without specifics",
      3: "Clear ask, but unclear use of funds/resources",
      4: "Specific ask with clear milestones",
      5: "Compelling ask with clear ROI and milestones",
    },
  },
];

export const DEFAULT_PITCH_RUBRIC: Omit<Rubric, "createdAt" | "updatedAt"> = {
  id: "standard-pitch",
  name: "Standard Pitch Rubric",
  description:
    "A balanced evaluation framework for early-stage pitches. Covers problem, solution, market, traction, team, and ask.",
  criteria: DEFAULT_RUBRIC_CRITERIA,
  createdBy: "system",
  isPublic: true,
};

// =============================================================================
// Session Defaults
// =============================================================================

export const DEFAULT_SESSION_DURATION_MINUTES = 120; // 2 hours
export const DEFAULT_PITCH_TIME_MINUTES = 5;
export const DEFAULT_QA_TIME_MINUTES = 5;
export const MAX_PROJECTS_PER_SESSION = 8;

// =============================================================================
// Weekly Update Prompts
// =============================================================================

export const WEEKLY_UPDATE_PROMPTS = {
  progress: [
    "What did you ship this week?",
    "What customer conversations did you have?",
    "What experiments did you run?",
    "What decisions did you make?",
  ],
  blockers: [
    "What's slowing you down?",
    "What questions are you stuck on?",
    "What resources do you need?",
    "What's the hardest problem right now?",
  ],
  nextWeek: [
    "What's the #1 thing you'll accomplish next week?",
    "What experiment will you run?",
    "Who will you talk to?",
    "What's the one thing that matters most?",
  ],
};

// =============================================================================
// Red-Team Question Bank (for AI assistance)
// =============================================================================

export const RED_TEAM_QUESTION_CATEGORIES = [
  {
    category: "Problem",
    questions: [
      "Why hasn't anyone solved this before?",
      "How do you know this is a top-3 priority for your customers?",
      "What happens if customers just keep using their current solution?",
      "Is this a vitamin or a painkiller?",
    ],
  },
  {
    category: "Solution",
    questions: [
      "What's your unfair advantage? Why can't a well-funded competitor copy this?",
      "What's the hardest technical challenge you've solved?",
      "Why is this 10x better, not just 10% better?",
      "What would make customers switch from their current solution?",
    ],
  },
  {
    category: "Market",
    questions: [
      "How do you acquire customers profitably at scale?",
      "What's your wedge into this market?",
      "Who are the first 100 customers and how do you reach them?",
      "What happens when the big players notice you?",
    ],
  },
  {
    category: "Traction",
    questions: [
      "What's the single metric that matters most right now?",
      "Why should I believe these numbers?",
      "What's your retention rate after 30/60/90 days?",
      "How many customers have paid and how much?",
    ],
  },
  {
    category: "Team",
    questions: [
      "Why are you the right team to solve this?",
      "What have you learned that gives you an edge?",
      "How do you handle disagreements as a team?",
      "What's the biggest mistake you've made so far?",
    ],
  },
  {
    category: "Financials",
    questions: [
      "How do you get to profitability?",
      "What's your burn rate and runway?",
      "What's the path to $1M ARR?",
      "What are your unit economics?",
    ],
  },
];

// =============================================================================
// Pitch Report Templates
// =============================================================================

export const PITCH_REPORT_SECTIONS = {
  overview: {
    title: "Overview",
    description: "High-level summary of pitch performance",
  },
  scores: {
    title: "Detailed Scores",
    description: "Criterion-by-criterion breakdown with judge consensus",
  },
  strengths: {
    title: "Top Strengths",
    description: "What resonated most with judges",
  },
  weaknesses: {
    title: "Areas for Improvement",
    description: "Where the pitch fell short",
  },
  questionBank: {
    title: "Question Bank",
    description: "Red-team questions you need to answer",
  },
  topFixes: {
    title: "Top Fixes",
    description: "Priority action items for your next iteration",
  },
  nextSteps: {
    title: "Next Steps",
    description: "Recommended actions before your next pitch",
  },
};

// =============================================================================
// Consensus Calculation
// =============================================================================

/**
 * Determines consensus level based on score variance
 */
export function calculateConsensus(
  scores: number[],
): "strong" | "moderate" | "split" {
  if (scores.length < 2) {
    return "strong";
  }

  const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
  const variance =
    scores.reduce((sum, s) => sum + Math.pow(s - avg, 2), 0) / scores.length;
  const stdDev = Math.sqrt(variance);

  // Thresholds for 1-5 scale
  if (stdDev < 0.5) {
    return "strong";
  }
  if (stdDev < 1.0) {
    return "moderate";
  }
  return "split";
}

/**
 * Calculates weighted average score from scorecard
 */
export function calculateOverallScore(
  scores: Record<string, { score: number }>,
  criteria: RubricCriterion[],
): number {
  let totalWeight = 0;
  let weightedSum = 0;

  for (const criterion of criteria) {
    const scoreEntry = scores[criterion.id];
    if (scoreEntry) {
      weightedSum += scoreEntry.score * criterion.weight;
      totalWeight += criterion.weight;
    }
  }

  return totalWeight > 0 ? weightedSum / totalWeight : 0;
}
