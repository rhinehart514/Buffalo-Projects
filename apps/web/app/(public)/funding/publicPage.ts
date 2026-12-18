import {
  fundingCheckedAt,
  fundingProgramPath,
  FUNDING_PATH,
  listOpenFunding,
} from "@/funding/catalog";
import type { PublicPageDescriptor } from "@/lib/publicPages";

const LLMS_DESCRIPTION =
  "Grants, loans, investment, pitch competitions, accelerators and incubators open to people starting companies in Buffalo and Western New York, soonest deadline first. Every fact is quoted from the organizer's own page and checked against it. MCP: search_funding (one program by its programId).";

/** The list and one page per open program. */
export function fundingPublicPages(today?: string): PublicPageDescriptor[] {
  const programs = listOpenFunding(today);
  return [
    {
      path: FUNDING_PATH,
      discovery: {
        llms: {
          label: "Funding for builders in Buffalo and WNY",
          description: LLMS_DESCRIPTION,
        },
        agents: { label: "Funding for builders in Buffalo and WNY" },
      },
      lastModified: fundingCheckedAt(programs) ?? "2026-12-07",
      changeFrequency: "daily",
      priority: 0.8,
    },
    ...programs.map(
      (program): PublicPageDescriptor => ({
        path: fundingProgramPath(program.id),
        lastModified: program.checkedAt,
        changeFrequency: "weekly",
        priority: 0.5,
      }),
    ),
  ];
}
