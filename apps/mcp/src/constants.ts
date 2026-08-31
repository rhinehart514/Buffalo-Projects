import { densityRubric } from "@buffalo/density";
import { projectExamples, projectTemplates } from "@buffalo/projectmd";
import { projectJsonSchema } from "@buffalo/schema";

export const buffaloMcpPackage = {
  name: "buffalo-projects-mcp",
  status: "stdio-server",
} as const;

export const profileCardResourceUri = "ui://buffalo-projects/profile-card.html";

export const accountCapabilityBoundary = {
  currentState:
    "Buffalo MCP can read and update owner-controlled Projects and WorkEntries only through the connected Builder account and its existing authority.",
  whatExists:
    "The MCP can inspect approved local roots, prepare Project and evidence views, and perform explicit owner-authorized writes through the hosted account boundary.",
  futureUse:
    "Builder-side evidence does not establish access, eligibility, referrals, external Results, or authority over source-owned Jobs, Events, services, and decisions.",
} as const;

export const buffaloResources = {
  "buffalo://schema/project": projectJsonSchema,
  "buffalo://templates/{type}": projectTemplates,
  "buffalo://examples/{type}": projectExamples,
  "buffalo://rubric": densityRubric,
} as const;
