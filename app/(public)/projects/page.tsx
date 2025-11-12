import { redirect } from "next/navigation";

/**
 * Legacy route: /projects
 * Redirects to: /dashboard/discover
 *
 * This maintains backward compatibility for bookmarks and shared links.
 */
export default function ProjectsRedirect() {
  redirect("/dashboard/discover");
}
