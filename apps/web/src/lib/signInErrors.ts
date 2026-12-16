/**
 * Fixed sign-in error codes passed through `/signin?error=<code>`.
 * The sign-in screen never renders query text directly: unknown values fall
 * back to a generic message so links cannot inject arbitrary copy.
 */
export const SIGN_IN_ERROR_MESSAGES = {
  linkedin_denied: "LinkedIn sign-in was cancelled.",
  linkedin_missing_code:
    "LinkedIn sign-in did not finish. Sign in with LinkedIn again.",
  linkedin_invalid_state:
    "LinkedIn sign-in expired. Sign in with LinkedIn again.",
  linkedin_token_failed:
    "LinkedIn did not confirm your sign-in. Try LinkedIn again, or use your email.",
  linkedin_profile_failed:
    "LinkedIn did not send your profile. Try LinkedIn again, or use your email.",
  linkedin_unverified_email:
    "Your LinkedIn account has no verified email. Verify one on LinkedIn, or use your email.",
  linkedin_email_exists:
    "This email is already registered. Sign in with your existing method before connecting LinkedIn.",
  linkedin_failed:
    "Unable to finish LinkedIn sign-in. Try again, or use your email.",
  claude_denied:
    "Claude sign-in didn’t finish. Try Claude again, or use another way in.",
  claude_invalid_state: "Claude sign-in expired. Try Claude again.",
  claude_token_failed:
    "Claude didn’t confirm your sign-in. Try Claude again, or use your email.",
  claude_unverified_email:
    "Claude didn’t send a verified email. Use your email to sign in instead.",
  claude_email_exists:
    "This email already has an account. Sign in the way you did before.",
  claude_unavailable:
    "This account can’t sign in with Claude. Use another way in.",
  claude_not_configured:
    "Claude sign-in isn’t available right now. Use your email.",
  claude_failed:
    "Couldn’t finish Claude sign-in. Try again, or use your email.",
  reauth_required: "For your security, sign in again to continue.",
} as const;

export type SignInErrorCode = keyof typeof SIGN_IN_ERROR_MESSAGES;

export const GENERIC_SIGN_IN_ERROR = "Unable to sign in. Try again.";

export function signInErrorMessage(code: string | null): string | null {
  if (!code) {
    return null;
  }
  return Object.hasOwn(SIGN_IN_ERROR_MESSAGES, code)
    ? SIGN_IN_ERROR_MESSAGES[code as SignInErrorCode]
    : GENERIC_SIGN_IN_ERROR;
}

export function signInErrorPath(code: SignInErrorCode): string {
  return `/signin?error=${code}`;
}
