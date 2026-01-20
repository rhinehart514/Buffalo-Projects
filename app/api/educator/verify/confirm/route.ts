/**
 * Confirm Educator Verification
 *
 * POST /api/educator/verify/confirm
 *
 * Verifies the code entered by the user and completes the
 * educator verification process.
 */

import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import { educatorVerificationService } from "@/services/educatorVerificationService";
import { logger } from "@/utils/logger";

interface ConfirmVerificationRequest {
  userId: string;
  code: string;
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as ConfirmVerificationRequest;
    const { userId, code } = body;

    if (!userId || !code) {
      return NextResponse.json(
        { error: "userId and code are required" },
        { status: 400 },
      );
    }

    // Verify the code
    const result = await educatorVerificationService.verifyCode(userId, code);

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    // Get updated verification status
    const status =
      await educatorVerificationService.getVerificationStatus(userId);

    return NextResponse.json({
      success: true,
      message:
        "Email verified successfully! You can now share workspace codes.",
      verification: status,
    });
  } catch (error) {
    logger.error("Failed to confirm educator verification", error);
    return NextResponse.json(
      { error: "Failed to verify code. Please try again." },
      { status: 500 },
    );
  }
}
