import { redirect } from "next/navigation";

// The public example/showcase is deferred for the public-now launch
// (outbound-first: builders make + send their own page). See WORK-SPEC.md §4.5.
// Original sample page preserved in git history; reactivate by restoring it.
export default function ExamplePage() {
  redirect("/");
}
