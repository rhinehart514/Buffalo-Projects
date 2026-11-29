import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";

import { Stage } from "./Stage";

import { nativeEventFor } from "@/composition/nativeEvents";
import { PUBLIC_SITE_URL } from "@/lib/publicPages";

export const dynamic = "force-dynamic";

// The metadata and the page read the same event once per request.
const readNativeEvent = cache((eventId: string) => nativeEventFor(eventId));

interface Props {
  params: Promise<{ eventId: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const event = await readNativeEvent((await params).eventId);
  return {
    title: event ? `${event.name} — stage` : "Stage",
    robots: { index: false, follow: false },
  };
}

/**
 * The projector view of a native event's lineup: who is on now in type the
 * back of the room can read, their link as a code to scan, and who is next.
 * Before the first spot it shows the event's own page to sign up on.
 */
export default async function StagePage({ params }: Props) {
  const { eventId } = await params;
  const event = await readNativeEvent(eventId);
  if (!event) {
    notFound();
  }
  return (
    <Stage
      eventId={eventId}
      name={event.name}
      host={event.host}
      pageUrl={`${PUBLIC_SITE_URL}/events/${encodeURIComponent(eventId)}`}
    />
  );
}
