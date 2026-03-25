import { NextResponse } from "next/server";

import { getBuilderByHandle } from "@/services/acceleratorService";

function formatCohort(cohort?: string): string {
  if (!cohort) {
    return "Builder";
  }
  // "spring-2026" → "Cohort 1 · 2026" (first cohort is spring 2026)
  const parts = cohort.split("-");
  const year = parts[1] ?? "2026";
  return `Cohort 1 \u00B7 ${year}`;
}

function buildSvg(cohortLabel: string): string {
  // Encode for XML safety
  const safe = cohortLabel
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="280" height="32" viewBox="0 0 280 32">
  <rect width="280" height="32" rx="6" fill="#1a1a2e"/>
  <rect width="140" height="32" rx="6" fill="#3b82f6"/>
  <rect x="134" width="6" height="32" fill="#3b82f6"/>
  <text x="70" y="20" font-family="system-ui,sans-serif" font-size="12" fill="white" text-anchor="middle" font-weight="600">Buffalo Builder</text>
  <text x="210" y="20" font-family="system-ui,sans-serif" font-size="12" fill="white" text-anchor="middle">${safe}</text>
</svg>`;
}

interface RouteParams {
  params: Promise<{ handle: string }>;
}

export async function GET(
  _request: Request,
  { params }: RouteParams,
): Promise<NextResponse> {
  const { handle } = await params;

  const builder = await getBuilderByHandle(handle);
  if (!builder) {
    return new NextResponse("Not found", { status: 404 });
  }

  const cohortLabel = formatCohort(builder.cohort);
  const svg = buildSvg(cohortLabel);

  return new NextResponse(svg, {
    status: 200,
    headers: {
      "Content-Type": "image/svg+xml",
      "Cache-Control": "public, max-age=86400",
    },
  });
}
