import { densityRubric } from "@buffalo/density";
import { projectExamples, projectTemplates } from "@buffalo/projectmd";
import { projectJsonSchema } from "@buffalo/schema";

export const buffaloMcpPackage = {
  name: "buffalo-projects-mcp",
  status: "stdio-server",
} as const;

export const profileCardResourceUri = "ui://buffalo-projects/profile-card.html";

export const opportunityBoundary = {
  currentState:
    "Buffalo Projects provides read-only routing: it matches a builder against a public, aggregated corpus of Buffalo events and opportunities (grants, programs, fellowships, competitions) and surfaces what fits plus the gap to each target's own stated eligibility. It does NOT host opportunity supply, run a two-sided marketplace, make referrals, or guarantee access to mentors, recruiters, sponsors, grants, internships, or customers.",
  whatExists:
    "The MCP captures and organizes builder-side work signals (projects, work entries, evidence links, velocity summaries, resume-style briefs, vouch requests) and routes the builder to fitting public Buffalo opportunities — either via the in-app keyword fallback (buffalo.match_opportunities) or by handing the builder's own agent a rich reasoning packet to match over and submit (buffalo.get_match_packet / buffalo.submit_matches).",
  futureUse:
    "Matching is discovery over public supply that already exists, not a seeded or guaranteed opportunity system; access, referrals, and placement are not provided.",
} as const;

export const buffaloResources = {
  "buffalo://schema/project": projectJsonSchema,
  "buffalo://templates/{type}": projectTemplates,
  "buffalo://examples/{type}": projectExamples,
  "buffalo://rubric": densityRubric,
} as const;
