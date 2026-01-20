/**
 * Educator Verification Service
 *
 * Handles .edu email verification for educators who want to share workspace codes.
 * Key decisions (Jan 2026 Pivot):
 * - Anyone can create a workspace
 * - Only .edu verified users can share workspace join codes
 * - Verification via email code
 */

import {
  doc,
  getDoc,
  setDoc,
  deleteDoc,
  serverTimestamp,
} from "firebase/firestore";

import { db, requireFirestore } from "./firebase";

import type { EducatorVerification, User } from "@/types";
import { getEmailConfig, getSiteUrl, isEmailConfigured } from "@/utils/env";
import { logger } from "@/utils/logger";

const VERIFICATION_CODE_LENGTH = 6;
const VERIFICATION_EXPIRY_MS = 30 * 60 * 1000; // 30 minutes

interface PendingVerification {
  userId: string;
  email: string;
  code: string;
  createdAt: number;
  expiresAt: number;
}

/**
 * Common .edu domains and their institution names
 * Expanded list for better institution detection
 */
const KNOWN_INSTITUTIONS: Record<string, string> = {
  "buffalo.edu": "University at Buffalo",
  "ub.edu": "University at Buffalo",
  "stanford.edu": "Stanford University",
  "mit.edu": "Massachusetts Institute of Technology",
  "harvard.edu": "Harvard University",
  "berkeley.edu": "UC Berkeley",
  "ucla.edu": "UCLA",
  "cmu.edu": "Carnegie Mellon University",
  "cornell.edu": "Cornell University",
  "columbia.edu": "Columbia University",
  "yale.edu": "Yale University",
  "princeton.edu": "Princeton University",
  "nyu.edu": "New York University",
  "umich.edu": "University of Michigan",
  "gatech.edu": "Georgia Tech",
  "caltech.edu": "California Institute of Technology",
  "uchicago.edu": "University of Chicago",
  "upenn.edu": "University of Pennsylvania",
  "duke.edu": "Duke University",
  "northwestern.edu": "Northwestern University",
  "canisius.edu": "Canisius University",
  "daemen.edu": "Daemen University",
  "medaille.edu": "Medaille University",
};

class EducatorVerificationService {
  private static instance: EducatorVerificationService;

  private constructor() {
    return;
  }

  static getInstance(): EducatorVerificationService {
    if (!EducatorVerificationService.instance) {
      EducatorVerificationService.instance = new EducatorVerificationService();
    }
    return EducatorVerificationService.instance;
  }

  /**
   * Check if an email is a .edu email
   */
  isEduEmail(email: string): boolean {
    if (!email) {
      return false;
    }
    const domain = email.toLowerCase().split("@")[1];
    return domain?.endsWith(".edu") ?? false;
  }

  /**
   * Extract institution name from .edu email domain
   */
  getInstitutionFromEmail(email: string): string | undefined {
    if (!this.isEduEmail(email)) {
      return undefined;
    }

    const domain = email.toLowerCase().split("@")[1];
    if (!domain) {
      return undefined;
    }

    // Check known institutions first
    if (KNOWN_INSTITUTIONS[domain]) {
      return KNOWN_INSTITUTIONS[domain];
    }

    // Generate institution name from domain
    // e.g., "example.edu" -> "Example University"
    const baseName = domain.replace(".edu", "");
    const words = baseName
      .split(".")
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1));
    return `${words.join(" ")} University`;
  }

  /**
   * Generate a verification code
   */
  private generateCode(): string {
    // Generate a 6-character alphanumeric code
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // Excluding confusing chars
    let code = "";
    for (let i = 0; i < VERIFICATION_CODE_LENGTH; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return code;
  }

  /**
   * Start verification process for an email
   * Returns the verification code (for API route to send via email)
   */
  async startVerification(
    userId: string,
    email: string,
  ): Promise<{ code: string; error?: string }> {
    if (!this.isEduEmail(email)) {
      return { code: "", error: "Email must be a .edu address" };
    }

    const firestore = requireFirestore();
    const code = this.generateCode();
    const now = Date.now();

    const pending: PendingVerification = {
      userId,
      email: email.toLowerCase(),
      code,
      createdAt: now,
      expiresAt: now + VERIFICATION_EXPIRY_MS,
    };

    // Store pending verification
    await setDoc(
      doc(firestore, "educatorVerifications", `${userId}_pending`),
      pending,
    );

    // Update user's verification status to pending
    await setDoc(
      doc(firestore, "users", userId),
      {
        educatorVerification: {
          isVerified: false,
          status: "pending",
        } satisfies Partial<EducatorVerification>,
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );

    logger.info("Started educator verification", {
      userId,
      email: email.toLowerCase(),
    });

    return { code };
  }

  /**
   * Verify the code entered by user
   */
  async verifyCode(
    userId: string,
    inputCode: string,
  ): Promise<{ success: boolean; error?: string }> {
    const firestore = requireFirestore();

    // Get pending verification
    const pendingDoc = await getDoc(
      doc(firestore, "educatorVerifications", `${userId}_pending`),
    );

    if (!pendingDoc.exists()) {
      return {
        success: false,
        error: "No pending verification found. Please request a new code.",
      };
    }

    const pending = pendingDoc.data() as PendingVerification;

    // Check if expired
    if (Date.now() > pending.expiresAt) {
      await deleteDoc(
        doc(firestore, "educatorVerifications", `${userId}_pending`),
      );
      return {
        success: false,
        error: "Verification code expired. Please request a new code.",
      };
    }

    // Check code
    if (pending.code !== inputCode.toUpperCase()) {
      return { success: false, error: "Invalid verification code" };
    }

    // Success - update user's verification status
    const institution = this.getInstitutionFromEmail(pending.email);
    const verification: EducatorVerification = {
      isVerified: true,
      verifiedEmail: pending.email,
      verifiedAt: new Date().toISOString(),
      institution,
      status: "verified",
    };

    await setDoc(
      doc(firestore, "users", userId),
      {
        educatorVerification: verification,
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );

    // Delete pending verification
    await deleteDoc(
      doc(firestore, "educatorVerifications", `${userId}_pending`),
    );

    logger.info("Educator verification completed", { userId, institution });

    return { success: true };
  }

  /**
   * Get current verification status for a user
   */
  async getVerificationStatus(
    userId: string,
  ): Promise<EducatorVerification | null> {
    if (!db) {
      return null;
    }

    try {
      const userDoc = await getDoc(doc(db, "users", userId));
      if (!userDoc.exists()) {
        return null;
      }

      const userData = userDoc.data() as User;
      return userData.educatorVerification ?? null;
    } catch (error) {
      logger.error("Failed to get verification status", error);
      return null;
    }
  }

  /**
   * Check if current user can share workspace codes
   */
  async canShareWorkspaceCode(userId: string): Promise<boolean> {
    const status = await this.getVerificationStatus(userId);
    return status?.isVerified === true;
  }

  /**
   * Revoke educator verification (admin or self action)
   */
  async revokeVerification(userId: string): Promise<void> {
    const firestore = requireFirestore();

    await setDoc(
      doc(firestore, "users", userId),
      {
        educatorVerification: {
          isVerified: false,
          status: "none",
        } satisfies Partial<EducatorVerification>,
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );

    logger.info("Educator verification revoked", { userId });
  }

  /**
   * Send verification email with code
   * Should be called from API route after startVerification
   */
  async sendVerificationEmail(
    toEmail: string,
    code: string,
    recipientName?: string,
  ): Promise<boolean> {
    if (!isEmailConfigured()) {
      logger.warn("Email not configured; cannot send verification email");
      return false;
    }

    const config = getEmailConfig();
    const siteUrl = getSiteUrl();

    const salutation = recipientName
      ? `Hi ${this.escapeHtml(recipientName)},`
      : "Hi,";

    const html = `
      <div style="font-family: 'Geist Sans', system-ui, -apple-system, sans-serif; color: #0b0d0f; line-height: 1.6;">
        <p>${salutation}</p>
        <p>Your verification code for Buffalo Projects educator access is:</p>
        <div style="margin: 24px 0; padding: 20px 32px; background: #f4f3ff; border-radius: 12px; text-align: center;">
          <span style="font-size: 32px; font-weight: bold; letter-spacing: 4px; color: #7c3aed;">${code}</span>
        </div>
        <p>This code will expire in 30 minutes.</p>
        <p>Once verified, you'll be able to share workspace join codes with your students.</p>
        <p style="margin-top: 24px; font-size: 13px; color: #475569;">
          If you didn't request this code, you can safely ignore this email.
        </p>
        <p style="margin-top: 16px;">
          <a href="${siteUrl}" style="color: #7c3aed; text-decoration: none;">Buffalo Projects</a>
        </p>
      </div>
    `;

    if (config.provider === "resend") {
      try {
        const response = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${config.apiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            from: `${config.fromName} <${config.fromEmail}>`,
            to: [toEmail],
            subject: "Your Buffalo Projects Verification Code",
            html,
          }),
        });

        if (!response.ok) {
          const detail = await response.text();
          logger.warn("Resend email API responded with error", detail);
          return false;
        }

        return true;
      } catch (error) {
        logger.error("Failed to send verification email via Resend", error);
        return false;
      }
    }

    logger.info("Email provider not implemented; verification code logged");
    return false;
  }

  private escapeHtml(value: string): string {
    return value
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }
}

export const educatorVerificationService =
  EducatorVerificationService.getInstance();
