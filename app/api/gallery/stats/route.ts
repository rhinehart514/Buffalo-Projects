import { NextResponse } from "next/server";

import { galleryAccessService } from "@/services/galleryAccessService";

/**
 * GET /api/gallery/stats
 * Returns gallery metadata for client-side polling
 * Public endpoint - no auth required
 */
export async function GET() {
  try {
    const metadata = await galleryAccessService.getMetadata();
    const { publicProjectCount, openThreshold, isManuallyOpened } = metadata;

    const percentComplete = Math.min(
      Math.round((publicProjectCount / openThreshold) * 100),
      100,
    );

    const isOpen =
      publicProjectCount >= openThreshold || isManuallyOpened === true;

    return NextResponse.json({
      projectCount: publicProjectCount,
      threshold: openThreshold,
      percentComplete,
      isOpen,
      isManuallyOpened,
      lastUpdated: metadata.lastUpdated,
    });
  } catch (error) {
    console.error("Failed to fetch gallery stats:", error);
    return NextResponse.json(
      {
        error: "Failed to fetch gallery stats",
        projectCount: 0,
        threshold: 20,
        percentComplete: 0,
        isOpen: false,
      },
      { status: 500 },
    );
  }
}
