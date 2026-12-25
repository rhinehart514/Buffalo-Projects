import { isResourceAccessRedirect } from "./resourceAccessRedirect";

/** Explain the destination without changing the account or its authority. */
export function authContext(destination: string | null) {
  if (isResourceAccessRedirect(destination)) {
    return {
      eyebrow: "Organization stewardship",
      title: "Sign in to manage.",
      description:
        "Request access to maintain this organization’s page. Its information stays unchanged while your request is reviewed.",
      signupDescription:
        "Create your personal login to request stewardship of this organization. Your request will be reviewed before editing access is granted.",
    };
  }
  return {
    eyebrow: "Your work",
    title: "Pick up where you left off.",
    description:
      "Return to your projects, continue your work, and choose what to share.",
    signupDescription:
      "Create your account to keep your projects and choose what to share.",
  };
}
