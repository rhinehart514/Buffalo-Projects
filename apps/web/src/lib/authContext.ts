import { isResourceAccessRedirect } from "./resourceAccessRedirect";

/** Explain the destination without changing the account or its authority. */
export function authContext(destination: string | null) {
  if (
    destination &&
    /^\/organizations\/[^/?#]+\/claim(?:[/?#]|$)/u.test(destination)
  ) {
    return {
      eyebrow: "Organization stewardship",
      title: "Sign in to manage.",
      description:
        "Request access to maintain this organization’s page. Its information stays unchanged while your request is reviewed.",
      signupDescription:
        "Create your personal login to request stewardship of this organization. Your request will be reviewed before editing access is granted.",
    };
  }
  if (destination && /^\/manage\/spaces(?:[/?#]|$)/u.test(destination)) {
    return {
      eyebrow: "Space operations",
      title: "Sign in to manage.",
      description:
        "Return to your Space’s information, access settings, and requests. Your operator permissions determine what you can change.",
      signupDescription:
        "Create your personal login to access the Space you have been invited to manage. The operator controls permissions.",
    };
  }
  if (destination && /^\/manage\/cohorts(?:[/?#]|$)/u.test(destination)) {
    return {
      eyebrow: "Group work",
      title: "Sign in to manage.",
      description:
        "Continue with your group, respond to an invitation, or organize your next meeting. Group work stays private unless participants choose to share it.",
      signupDescription:
        "Create your personal login to continue with your group. Signing up does not accept an invitation or publish your participation.",
    };
  }
  if (destination && /^\/manage\/organizations(?:[/?#]|$)/u.test(destination)) {
    return {
      eyebrow: "Organization management",
      title: "Sign in to manage.",
      description:
        "Return to your organization’s page, review changes, and publish the information you are authorized to maintain.",
      signupDescription:
        "Create your personal login to access this organization. An authorized steward grants editing and publishing permissions.",
    };
  }
  if (isResourceAccessRedirect(destination)) {
    return {
      eyebrow: "Manage",
      title: "Sign in to manage.",
      description:
        "Manage the organizations, spaces, and groups you have permission to update.",
      signupDescription:
        "Create your personal login to manage an organization, Space, or group. Access is granted separately by the people responsible for it.",
    };
  }
  if (
    destination &&
    /^\/app\/profile(?:-preview)?(?:[/?#]|$)/u.test(destination)
  ) {
    return {
      eyebrow: "Your profile",
      title: "Edit your profile.",
      description:
        "Edit your profile, preview your work, and choose what other people can see.",
      signupDescription:
        "Create your account to develop your profile and choose what to share.",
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
