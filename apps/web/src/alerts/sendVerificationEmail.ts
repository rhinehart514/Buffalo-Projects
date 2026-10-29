/**
 * Sends the signed-in person's verification email, loading Firebase Auth on
 * the call rather than with the page. The alert controls sit in the public
 * map's search results, where the SDK was most of the first-load JS.
 */
export async function sendVerificationEmail(): Promise<void> {
  const { authService } = await import("@/services/firebaseAuth");
  await authService.sendVerificationEmail();
}
