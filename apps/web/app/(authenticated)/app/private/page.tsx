import { redirect } from "next/navigation";

// Private projects folded into /app on 13 Nov 2026: a project is kept private
// by its sharing level.
export default function PrivateProjectsPage() {
  redirect("/app?view=projects");
}
