import { calendarResponse } from "@/lib/feeds";
import { DOOR_DATES_WORDS } from "@/releases/season/handoff";
import { doorCalendar } from "@/releases/season/season";

/** One door's day as a calendar event: "Nudge me when it opens", "Add to calendar". */
export function GET(request: Request) {
  const date = new URL(request.url).searchParams.get("date") ?? "";
  const calendar = doorCalendar(date);
  if (!calendar) {
    return new Response(
      `No door opens on that date. Doors run ${DOOR_DATES_WORDS}.`,
      {
        status: 404,
        headers: { "Content-Type": "text/plain; charset=utf-8" },
      },
    );
  }
  return calendarResponse(calendar, {
    filename: `buffalo-projects-door-${date}`,
    cache: "public, max-age=3600",
    download: true,
  });
}
