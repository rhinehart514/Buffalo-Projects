/**
 * Get Educator Verification Status
 *
 * GET /api/educator/verify/status?userId=xxx
 *
 * Returns the current verification status for a user.
 */

import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import { educatorVerificationService } from "@/services/educatorVerificationService";
import { logger } from "@/utils/logger";

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const userId = searchParams.get("userId");

    if (!userId) {
      return NextResponse.json(
        { error: "userId is required" },
        { status: 400 },
      );
    }

    const status =
      await educatorVerificationService.getVerificationStatus(userId);
    const canShareCode =
      await educatorVerificationService.canShareWorkspaceCode(userId);

    return NextResponse.json({
      verification: status,
      canShareCode,
    });
  } catch (error) {
    logger.error("Failed to get educator verification status", error);
    return NextResponse.json(
      { error: "Failed to get verification status" },
      { status: 500 },
    );
  }
}
