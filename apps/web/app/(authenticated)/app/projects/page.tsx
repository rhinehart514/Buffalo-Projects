import { redirect } from "next/navigation";

// Projects folded into /app on 12 Nov 2026 (21 routes → 9 surfaces).
export default function ProjectsPage() {
  redirect("/app?view=projects");
}
