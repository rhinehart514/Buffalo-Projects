/**
 * Fixed sign-in error codes passed through `/signin?error=<code>`.
 * The sign-in screen never renders query text directly: unknown values fall
 * back to a generic message so links cannot inject arbitrary copy.
 */
export const SIGN_IN_ERROR_MESSAGES = {
  linkedin_denied: "LinkedIn sign-in was cancelled.",
  linkedin_missing_code: "LinkedIn sign-in did not finish. Please try again.",
  linkedin_invalid_state: "LinkedIn sign-in expired. Please try again.",
  linkedin_token_failed: "Failed to authenticate with LinkedIn.",
  linkedin_profile_failed: "Failed to get your LinkedIn profile.",
  linkedin_unverified_email:
    "LinkedIn account must provide a verified email address.",
  linkedin_email_exists:
    "This email is already registered. Sign in with your existing method before connecting LinkedIn.",
  linkedin_failed: "Something went wrong. Please try again.",
  reauth_required: "For your security, sign in again to continue.",
} as const;

export type SignInErrorCode = keyof typeof SIGN_IN_ERROR_MESSAGES;

export const GENERIC_SIGN_IN_ERROR = "Sign-in failed. Please try again.";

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
