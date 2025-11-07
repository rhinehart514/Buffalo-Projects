import { redirect } from "next/navigation";

/**
 * Legacy route: /studio/new
 * Redirects to: /workspace/new
 *
 * This maintains backward compatibility for bookmarks and shared links.
 */
export default function StudioNewRedirect() {
  redirect("/workspace/new");
}
