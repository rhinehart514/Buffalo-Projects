"use client";

import {
  isHappeningNow,
  type PublishedSpan,
  useBuffaloClock,
} from "@/events/useBuffaloClock";

/**
 * The listing's status, except while the reader's clock sits inside the
 * published start and end: then it is happening now. Read on the client,
 * because the page is cached and the server's hour is not the reader's.
 */
export function EventStatus({
  status,
  span,
}: {
  status: string;
  span: PublishedSpan | null;
}) {
  const now = useBuffaloClock();
  return <>{isHappeningNow(span, now) ? "Happening now" : status}</>;
}
