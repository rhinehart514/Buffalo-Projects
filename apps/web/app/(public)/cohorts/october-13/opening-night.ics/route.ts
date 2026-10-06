import { buildOpeningNightCalendar } from "@/incubator/openingNightCalendar";

export function GET() {
  return new Response(buildOpeningNightCalendar(), {
    headers: {
      "Cache-Control": "public, max-age=3600",
      "Content-Disposition":
        'attachment; filename="buffalo-projects-opening-night.ics"',
      "Content-Type": "text/calendar; charset=utf-8",
    },
  });
}
