import { redirect } from "next/navigation";

// Public school directories are deferred for the public-now launch (no public
// browse; outbound-first). See WORK-SPEC.md §4.5. Original directory page
// preserved in git history; reactivate by restoring it.
export default function SchoolDirectoryPage() {
  redirect("/");
}
