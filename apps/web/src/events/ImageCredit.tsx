import type { PublishedEvent } from "./schema";
import { hostName } from "./topicPages";

/**
 * Where an event's picture came from: "Image from meetup.com", linked to the
 * picture the host published. Nothing when the event shows no picture of its
 * own.
 */
export function EventImageCredit({
  event,
}: {
  event: Pick<PublishedEvent, "imagePath" | "imageSourceUrl" | "sourceUrl">;
}) {
  if (!event.imagePath || !event.imageSourceUrl) {
    return null;
  }
  return (
    <>
      Image from{" "}
      <a href={event.imageSourceUrl} rel="noreferrer">
        {hostName(event.sourceUrl) ?? hostName(event.imageSourceUrl)}
      </a>
    </>
  );
}
