/**
 * Feature Flags Configuration
 *
 * Centralized feature toggle system for staged rollouts
 */

// Other feature flags
export const ENABLE_COMMENTS =
  process.env["NEXT_PUBLIC_ENABLE_COMMENTS"] === "true";
export const ENABLE_MENTOR_MODE =
  process.env["NEXT_PUBLIC_ENABLE_MENTOR_MODE"] === "true";
export const ENABLE_GROUPS =
  process.env["NEXT_PUBLIC_ENABLE_GROUPS"] === "true";
