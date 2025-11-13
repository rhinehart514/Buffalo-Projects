import { GalleryScreen } from "./GalleryScreen";

// Force dynamic rendering
export const dynamic = "force-dynamic";

export const metadata = {
  title: "Discover Projects | Buffalo Projects",
  description: "Browse and discover projects from the Buffalo community",
};

/**
 * Discover Page
 *
 * Browse public projects from the community.
 * Moved from /gallery to /dashboard/discover to create a unified authenticated hub.
 *
 * Auth is enforced by:
 * - Client-side: Firebase auth checks in GalleryScreen component
 * - Firestore rules: Prevent unauthorized data access
 * - Middleware: Route group protection (when enabled)
 *
 * Note: Firebase Client SDK uses IndexedDB/localStorage for tokens, not session cookies.
 * Server-side cookie checks would cause redirect loops with client-side Firebase auth.
 */
export default function DiscoverPage() {
  return <GalleryScreen />;
}
