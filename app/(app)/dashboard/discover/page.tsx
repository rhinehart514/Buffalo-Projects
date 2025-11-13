import { cookies } from "next/headers";
import { redirect } from "next/navigation";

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
 * Auth is enforced by server-side session validation (checks for auth cookie).
 * Unauthenticated users are redirected to sign-in with a return URL.
 */
export default async function DiscoverPage() {
  // Server-side auth check: validate session cookie exists
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get("session");

  // If no session cookie, redirect to sign-in with return URL
  if (!sessionCookie) {
    redirect("/signin?redirect=/dashboard/discover");
  }

  return <GalleryScreen />;
}
