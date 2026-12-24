import { alertPage } from "@/alerts/pages";
import { CACHE_CONTROL } from "@/lib/http/cache";

/** The plain page behind a cohort email link; `action` is trusted markup. */
export function linkPage(
  status: number,
  title: string,
  message: string,
  action = "",
) {
  return new Response(alertPage(title, message, action), {
    status,
    headers: {
      "Cache-Control": CACHE_CONTROL.noStore,
      "Content-Type": "text/html; charset=utf-8",
      "Referrer-Policy": "no-referrer",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}
