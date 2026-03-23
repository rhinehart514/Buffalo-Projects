import { NextResponse } from "next/server";

import { getBuilderByHandle } from "@/services/acceleratorService";

const SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="220" height="28" viewBox="0 0 220 28">
  <rect width="220" height="28" rx="4" fill="rgba(10,10,10,0.9)"/>
  <text x="110" y="18" font-family="system-ui,sans-serif" font-size="11" fill="rgba(255,255,255,0.7)" text-anchor="middle">Built with Buffalo Projects</text>
</svg>`;

interface RouteParams {
  params: Promise<{ handle: string }>;
}

export async function GET(
  _request: Request,
  { params }: RouteParams,
): Promise<NextResponse> {
  const { handle } = await params;

  const builder = await getBuilderByHandle(handle);
  if (!builder || builder.profilePublic === false) {
    return new NextResponse("Not found", { status: 404 });
  }

  return new NextResponse(SVG, {
    status: 200,
    headers: {
      "Content-Type": "image/svg+xml",
      "Cache-Control": "public, max-age=86400",
    },
  });
}
