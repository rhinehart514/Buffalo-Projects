import { fundingCalendar } from "@/funding/calendar";
import { getOpenFunding } from "@/funding/catalog";
import { calendarResponse } from "@/lib/feeds";

export const revalidate = 3600;

/** One program's deadline (or opening day) as a calendar file. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  const { id } = await params;
  const program = getOpenFunding(id);
  const calendar = program ? fundingCalendar(program) : null;
  if (!program || !calendar) {
    return new Response("No date to add: this program is closed or rolling.", {
      status: 404,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }
  return calendarResponse(calendar, {
    filename: program.id,
    cache: "public, max-age=3600",
    download: true,
  });
}
