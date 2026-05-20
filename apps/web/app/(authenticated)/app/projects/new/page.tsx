import { redirect } from "next/navigation";

// Server-side 307 redirect. /app handles ?new=1 by opening the
// new-project flow inline.
export default function NewProjectPage() {
  redirect("/app?new=1");
}
