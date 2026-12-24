import { authErrorSchema, authUserNotFoundSchema } from "@/services/authErrors";
import { adminAuth } from "@/services/firebaseAdmin";

interface CohortAccountAuth {
  getUserByEmail(email: string): Promise<{ uid: string }>;
  createUser(input: {
    email: string;
    emailVerified: boolean;
  }): Promise<{ uid: string }>;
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
    if (!authUserNotFoundSchema.safeParse(error).success) {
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
    if (
      authErrorSchema.safeParse(error).data?.code !==
      "auth/email-already-exists"
    ) {
      throw error;
    }
  }
}
