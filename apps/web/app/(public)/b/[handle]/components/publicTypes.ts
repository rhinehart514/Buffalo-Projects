/**
 * Compatibility export for the authored Builder renderers. The application
 * projection owns these public DTOs so routes cannot drift from one another.
 */
export type {
  PublicBuilderClient,
  PublicGitHubActivity,
  PublicGitHubStats,
  PublicProjectClient,
  PublicProjectVisibility,
  PublicVouchClient,
  PublicWorkEntryClient,
} from "@/composition/publicBuilderTypes";
