/**
 * Privacy state machine for builders and projects.
 *
 * States: private → link → public (and any reverse transition)
 *
 * - private: only authenticated owner can see
 * - link: anyone with share token URL can see
 * - public: indexed, discoverable in Buffalo surfaces, matchable to opportunities
 */

import { nanoid } from "nanoid";

import type { ProjectPrivacy } from "@/types/accelerator";

export function generateShareToken(): string {
  return nanoid(21);
}

/**
 * Determine the effective privacy state.
 * Falls back to legacy profilePublic boolean.
 */
export function resolvePrivacy(
  privacy?: ProjectPrivacy,
  profilePublic?: boolean,
): ProjectPrivacy {
  if (privacy) {
    return privacy;
  }
  if (profilePublic === true) {
    return "public";
  }
  return "private";
}

/**
 * Whether the privacy state allows public indexing.
 */
export function isPubliclyVisible(privacy: ProjectPrivacy): boolean {
  return privacy === "public";
}

/**
 * Whether the privacy state allows link-based access.
 */
export function isLinkAccessible(privacy: ProjectPrivacy): boolean {
  return privacy === "link" || privacy === "public";
}

/**
 * Privacy label for UI display.
 */
export function privacyLabel(privacy: ProjectPrivacy): string {
  switch (privacy) {
    case "private":
      return "Private";
    case "link":
      return "Share by link";
    case "public":
      return "Public";
    case "encrypted":
      return "Encrypted";
  }
}

/**
 * Privacy description for UI.
 */
export function privacyDescription(privacy: ProjectPrivacy): string {
  switch (privacy) {
    case "private":
      return "Only you can see this project";
    case "link":
      return "Anyone with the link can view";
    case "public":
      return "Visible anywhere public projects are surfaced";
    case "encrypted":
      return "End-to-end encrypted — not even we can read it";
  }
}
