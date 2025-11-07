import { redirect } from "next/navigation";

/**
 * Legacy route: /projects
 * Redirects to: /gallery
 *
 * This maintains backward compatibility for bookmarks and shared links.
 */
export default function ProjectsRedirect() {
  redirect("/gallery");
}
