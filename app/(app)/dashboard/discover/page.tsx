import { GalleryScreen } from "../../../(public)/gallery/GalleryScreen";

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
 * Auth is enforced by middleware on the (app) route group.
 */
export default function DiscoverPage() {
  return <GalleryScreen />;
}
