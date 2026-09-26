import { z } from "zod";

import { adminAuth } from "@/services/firebaseAdmin";

const providerErrorSchema = z.object({ code: z.string() });

interface CohortAccountAuth {
  getUserByEmail(email: string): Promise<{ uid: string }>;
  createUser(input: { email: string; emailVerified: boolean }): Promise<{ uid: string }>;
}

/** Provision an account only after the mailbox confirmation link was used. */
export async function ensureCohortSignupAccount(
  email: string,
  auth: CohortAccountAuth = adminAuth,
): Promise<void> {
  const normalizedEmail = email.trim().toLowerCase();
  try {
    await auth.getUserByEmail(normalizedEmail);
    return;
  } catch (error) {
    const parsed = providerErrorSchema.safeParse(error);
    if (!parsed.success || parsed.data.code !== "auth/user-not-found") {
      throw error;
    }
  }

  try {
    await auth.createUser({
      email: normalizedEmail,
      emailVerified: true,
    });
  } catch (error) {
    // A concurrent signup may have created the same account after the lookup.
    const parsed = providerErrorSchema.safeParse(error);
    if (!parsed.success || parsed.data.code !== "auth/email-already-exists") {
      throw error;
    }
  }
}
