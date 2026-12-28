import { buildJson, httpResponse } from "@/lib/http/response";
import { APP_DATA, isAppData } from "@/whole/appData";

export const dynamic = "force-static";
export const dynamicParams = false;

export const generateStaticParams = () =>
  Object.keys(APP_DATA).map((name) => ({ name }));

/**
 * GET /api/whole/data/{openings,rules,icons,land}: the files home's working
 * screens look things up in. They stay on the server, so a page never carries
 * them; a screen asks for the ones it needs. All of it is public.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ name: string }> },
) {
  const { name } = await params;
  if (!isAppData(name)) {
    return buildJson({ error: "Not found" }, 404);
  }
  return httpResponse(JSON.stringify(APP_DATA[name]), {
    headers: {
      "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
      "Content-Type": "application/json",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
