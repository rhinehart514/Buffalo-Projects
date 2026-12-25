import { buildWeeklyNightCalendar } from "@/incubator/weeklyNightCalendar";
import { calendarResponse } from "@/lib/feeds";

export function GET() {
  return calendarResponse(buildWeeklyNightCalendar(), {
    filename: "buffalo-projects-tuesday-nights",
    cache: "public, max-age=3600",
    download: true,
  });
}
