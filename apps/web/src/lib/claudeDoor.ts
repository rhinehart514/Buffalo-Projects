/*
 * Whether the Continue with Claude door is set up and whom to offer it to.
 * The door itself is app/api/auth/claude.
 */

/** The Console app's credentials, or null while the door isn't set up. */
export function claudeSignInConfig(): {
  clientId: string;
  clientSecret: string;
} | null {
  const clientId = process.env["CLAUDE_SIGNIN_CLIENT_ID"];
  const clientSecret = process.env["CLAUDE_SIGNIN_CLIENT_SECRET"];
  if (!clientId || !clientSecret || !process.env["OAUTH_STATE_SECRET"]) {
    return null;
  }
  return { clientId, clientSecret };
}

/**
 * Whether to offer the Claude button. Until the Console app is Active only
 * its test users can finish, so before CLAUDE_SIGNIN_OPEN=1 the button shows
 * only to someone Claude itself sent (idp_hint=claude, which Claude adds only
 * for people its dialog was shown to).
 */
export function offerClaudeDoor(cameFromClaude: boolean): boolean {
  if (!claudeSignInConfig()) {
    return false;
  }
  return cameFromClaude || process.env["CLAUDE_SIGNIN_OPEN"] === "1";
}

/** Whether a return path is a connector sign-in Claude started with idp_hint=claude. */
export function isClaudeConnectorReturn(returnTo: string | null): boolean {
  if (!returnTo) {
    return false;
  }
  const url = new URL(returnTo, "https://buffaloprojects.invalid");
  return (
    url.pathname === "/oauth/authorize" &&
    url.searchParams.get("idp_hint") === "claude"
  );
}
