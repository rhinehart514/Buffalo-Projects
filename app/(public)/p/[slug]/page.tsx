import { notFound } from "next/navigation";

/**
 * Legacy project showcase route.
 * Project pages now live at /b/[handle].
 * Return 404 so search engines drop stale links.
 */
export default function LegacyProjectPage() {
  notFound();
}
