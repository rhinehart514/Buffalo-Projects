import {
  openWidgetResponse,
  renderFundingWidget,
  widgetRows,
  widgetVia,
} from "@/embeds/openWidgets";
import { todayIso } from "@/time/buffaloDate";

export const dynamic = "force-dynamic";

/** Open startup funding as a widget any site may frame. ?rows=, ?via=. */
export function GET(request: Request): Response {
  const url = new URL(request.url);
  return openWidgetResponse(
    renderFundingWidget({
      today: todayIso(),
      via: widgetVia(url),
      rows: widgetRows(url),
    }),
  );
}
