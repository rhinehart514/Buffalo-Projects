import { redirect } from "next/navigation";

/**
 * Legacy project showcase route.
 * Proof pages now live at /b/[handle].
 * Redirect to home rather than 404.
 */
export default function LegacyProjectPage() {
  redirect("/");
}
