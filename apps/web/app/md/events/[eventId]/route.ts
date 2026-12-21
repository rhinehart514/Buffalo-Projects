import {
  eventMarkdown,
  markdownNotFound,
  markdownResponse,
} from "@/composition/agentMarkdown";
import { readEventContext } from "@/events/readContext";
import { eventView } from "@/surfaces/events";

/** /events/<id>.md, rewritten here by proxy.ts: the event page as Markdown. */

export const revalidate = 3600;

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ eventId: string }> },
): Promise<Response> {
  const [{ eventId }, context] = await Promise.all([
    params,
    readEventContext(),
  ]);
  const record = context.events.find((event) => event.id === eventId);
  if (!record) {
    return markdownNotFound();
  }
  const view = eventView(record);
  return markdownResponse(
    eventMarkdown({ record, view }, context.today),
    view.detailPath,
    revalidate,
  );
}
