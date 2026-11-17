import { publicRecordsCsv } from "@/publicRecords/counts";
import { publishedPublicRecordCounts } from "@/publicRecords/read";

/** Built with each deploy, from the public-records snapshot the build ships. */
export const dynamic = "force-static";

export function GET() {
  const counts = publishedPublicRecordCounts();
  if (!counts) {
    return new Response("Not found", { status: 404 });
  }
  return new Response(publicRecordsCsv(counts), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition":
        'inline; filename="buffalo-public-records-counts.csv"',
      "Access-Control-Allow-Origin": "*",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
