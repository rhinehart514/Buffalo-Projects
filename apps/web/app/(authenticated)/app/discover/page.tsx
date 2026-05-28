import { redirect } from "next/navigation";

// Discover is deferred for the public-now launch (see WORK-SPEC.md / robots).
export default function DiscoverPage() {
  redirect("/app");
}
