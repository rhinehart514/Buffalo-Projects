import { redirect } from "next/navigation";

/**
 * /projects route
 * Redirects to /dashboard/discover (the authenticated community gallery)
 */
export default function ProjectsPage() {
  redirect("/dashboard/discover");
}
