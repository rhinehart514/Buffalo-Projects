import { redirect } from "next/navigation";

/**
 * Legacy route: /studio
 * Redirects to: /workspace
 *
 * This maintains backward compatibility for bookmarks and shared links.
 */
export default function StudioRedirect() {
  redirect("/workspace");
}
