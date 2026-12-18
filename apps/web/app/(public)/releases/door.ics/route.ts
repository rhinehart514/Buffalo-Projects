import { doorCalendar } from "@/releases/season/season";

/** One door's day as a calendar event: "Nudge me when it opens", "Add to calendar". */
export function GET(request: Request) {
  const date = new URL(request.url).searchParams.get("date") ?? "";
  const calendar = doorCalendar(date);
  if (!calendar) {
    return new Response(
      "No door opens on that date. Doors run Dec 18 to Jan 1, then Jan 5.",
      {
        status: 404,
        headers: { "Content-Type": "text/plain; charset=utf-8" },
      },
    );
  }
  return new Response(calendar, {
    headers: {
      "Cache-Control": "public, max-age=3600",
      "Content-Disposition": `attachment; filename="buffalo-projects-door-${date}.ics"`,
      "Content-Type": "text/calendar; charset=utf-8",
    },
  });
}
