import { PUBLIC_SITE_URL } from "@/lib/publicPages";

/** The line of HTML that puts one Organization's open jobs on its own site. */
export function jobsWidgetSnippet(slug: string): string {
  return `<iframe src="${PUBLIC_SITE_URL}/embed/jobs?org=${encodeURIComponent(slug)}" title="Our open jobs" width="100%" height="560" style="border:0;max-width:640px" loading="lazy"></iframe>`;
}
