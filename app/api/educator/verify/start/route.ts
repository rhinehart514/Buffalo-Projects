/**
 * Start Educator Verification
 *
 * POST /api/educator/verify/start
 *
 * Initiates .edu email verification process for an educator.
 * Sends verification code to the provided email address.
 */

import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import { educatorVerificationService } from "@/services/educatorVerificationService";
import { logger } from "@/utils/logger";

interface StartVerificationRequest {
  userId: string;
  email: string;
  displayName?: string;
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as StartVerificationRequest;
    const { userId, email, displayName } = body;

    if (!userId || !email) {
      return NextResponse.json(
        { error: "userId and email are required" },
        { status: 400 },
      );
    }

    // Validate .edu email
    if (!educatorVerificationService.isEduEmail(email)) {
      return NextResponse.json(
        { error: "Email must be a valid .edu address" },
        { status: 400 },
      );
    }

    // Start verification and get code
    const result = await educatorVerificationService.startVerification(
      userId,
      email,
    );

    if (result.error) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    // Send verification email
    const emailSent = await educatorVerificationService.sendVerificationEmail(
      email,
      result.code,
      displayName,
    );

    if (!emailSent) {
      logger.warn(
        "Failed to send verification email; code generated but not delivered",
        { userId, email },
      );
      // Still return success since code was generated - user can request resend
    }

    const institution =
      educatorVerificationService.getInstitutionFromEmail(email);

    return NextResponse.json({
      success: true,
      message: "Verification code sent to your email",
      institution,
      emailSent,
    });
  } catch (error) {
    logger.error("Failed to start educator verification", error);
    return NextResponse.json(
      { error: "Failed to start verification. Please try again." },
      { status: 500 },
    );
  }
}
