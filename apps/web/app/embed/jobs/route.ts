import {
  openWidgetResponse,
  renderJobsWidget,
  renderWidgetNotFound,
  widgetRows,
  widgetVia,
} from "@/embeds/openWidgets";
import { readEventContext } from "@/events/readContext";
import { readJobsSnapshot } from "@/jobs/jobsSnapshot";
import { loadOrganizationPage } from "@/organizations/pageRead";
import { readOrganizationPageReads } from "@/organizations/pageReads";

export const dynamic = "force-dynamic";

/** One Organization's open jobs (?org=slug) as a widget any site may frame. */
export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const slug = url.searchParams.get("org")?.trim().toLowerCase();
  const projection = slug ? await loadOrganizationPage(slug) : null;
  if (!projection) {
    return openWidgetResponse(
      renderWidgetNotFound("That organization isn’t on Buffalo Projects."),
      404,
    );
  }
  const [jobs, events] = await Promise.all([
    readJobsSnapshot(),
    readEventContext(),
  ]);
  const { openRoles } = await readOrganizationPageReads(projection, {
    jobs,
    events,
  });
  return openWidgetResponse(
    renderJobsWidget({
      via: widgetVia(url),
      rows: widgetRows(url),
      openRoles,
    }),
  );
}
