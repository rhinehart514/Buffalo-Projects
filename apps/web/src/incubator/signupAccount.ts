import { adminAuth } from "@/services/firebaseAdmin";

function hasCode(error: unknown, code: string): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === code
  );
}

/** Provision an account without granting a session or asserting email ownership. */
export async function ensureCohortSignupAccount(email: string): Promise<void> {
  const normalizedEmail = email.trim().toLowerCase();
  try {
    await adminAuth.getUserByEmail(normalizedEmail);
    return;
  } catch (error) {
    if (!hasCode(error, "auth/user-not-found")) {
      throw error;
    }
  }

  try {
    await adminAuth.createUser({
      email: normalizedEmail,
      emailVerified: false,
    });
  } catch (error) {
    // A concurrent signup may have created the same account after the lookup.
    if (!hasCode(error, "auth/email-already-exists")) {
      throw error;
    }
  }
}
