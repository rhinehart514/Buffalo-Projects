import { readFile } from "node:fs/promises";
import path from "node:path";

import { ImageResponse } from "next/og";

import { cleanEventName, titleVenue } from "./eventPageMeta";

import { compilePublishedEventObject } from "@/composition/runtime";
import { eventUpcomingDate } from "@/events/publicIndex";
import { readEventContext } from "@/events/readContext";
import {
  eventDayLabel,
  eventStartLabel,
  venuePhoto,
} from "@/events/venuePhoto";
import { clipText, SHARE_CARD_SIZE, SHARE_CARD_TYPE } from "@/lib/shareCard";
import { landmarkPhoto } from "@/places/photos";
import { FOUNDATIONS } from "@/tokens/foundations";

export const runtime = "nodejs";
export const alt = "Event in Buffalo on Buffalo Projects";
export const size = SHARE_CARD_SIZE;
export const contentType = SHARE_CARD_TYPE;
// Rendered once per eventId and cached like the page beside it, not drawn
// again on every unfurl: each render is server time billed by the second.
export const revalidate = 3600;

/** Nothing is prebuilt; an empty list keeps the card cached (ISR) on demand. */
export function generateStaticParams(): Array<{ eventId: string }> {
  return [];
}

const PHOTO_WIDTH = 560;

async function publicFile(file: string, type: string): Promise<string> {
  const bytes = await readFile(path.join(process.cwd(), "public", file));
  return `data:${type};base64,${bytes.toString("base64")}`;
}

function titleSize(title: string): number {
  return title.length <= 24 ? 68 : title.length <= 44 ? 56 : 46;
}

/**
 * The event as its link preview: where it happens printed in ink on the
 * left, and on the right its name, its day and start, its venue, and whose
 * calendar said so. Every fact is the event's own; no photo of the venue
 * means the grain elevators.
 */
export default async function EventCard({
  params,
}: {
  params: Promise<{ eventId: string }>;
}) {
  const [{ eventId }, context] = await Promise.all([
    params,
    readEventContext(),
  ]);
  const record = context.events.find((event) => event.id === eventId);
  const compiled = record ? compilePublishedEventObject(record) : null;
  const view = record && compiled?.ok ? compiled.view : null;
  const date = record
    ? (eventUpcomingDate(record, context.today) ??
      record.occurrenceDates[0] ??
      null)
    : null;
  const start = view && date ? eventStartLabel(view.dateOrCadence, date) : null;
  const photo =
    (record ? venuePhoto(record) : null) ?? landmarkPhoto("grain-elevators");
  const [ink, mark] = await Promise.all([
    publicFile(photo.ink, "image/png"),
    publicFile("brand/buffalo-projects-app-icon.svg", "image/svg+xml"),
  ]);
  const title = clipText(
    view ? cleanEventName(view.name) : "Events in Buffalo and WNY",
    80,
  );
  const when = view
    ? date
      ? [eventDayLabel(date, context.today), start].filter(Boolean).join(" · ")
      : clipText(view.dateOrCadence, 48)
    : null;
  const venue = view ? titleVenue(view.venue, view.host) : null;
  const source = !record
    ? "Every event in Buffalo and WNY, from its source"
    : record.organizationRecord?.lineup
      ? `Posted by ${clipText(record.host, 40)}`
      : `From ${clipText(record.host, 40)}’s own ${record.feedId === null ? "page" : "calendar"}`;

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        background: FOUNDATIONS.canvas,
        color: FOUNDATIONS.ink,
        fontFamily: "system-ui, sans-serif",
      }}
    >
      <div
        style={{
          position: "relative",
          display: "flex",
          width: PHOTO_WIDTH,
          height: 630,
        }}
      >
        <img
          src={ink}
          alt=""
          width={PHOTO_WIDTH}
          height={630}
          style={{ width: PHOTO_WIDTH, height: 630, objectFit: "cover" }}
        />
        {/* The photo's credit travels with it, as on the page. */}
        <span
          style={{
            position: "absolute",
            left: 20,
            bottom: 16,
            padding: "4px 8px",
            fontSize: 14,
            color: FOUNDATIONS.ink2,
            background: FOUNDATIONS.canvas,
          }}
        >
          {clipText(`${photo.author}, ${photo.license}`, 60)}
        </span>
      </div>
      <div
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "56px 64px 52px 56px",
        }}
      >
        <span
          style={{
            fontFamily: "monospace",
            fontSize: 22,
            letterSpacing: "0.16em",
            textTransform: "uppercase",
            color: FOUNDATIONS.ink3,
          }}
        >
          Event · Buffalo
        </span>
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <span
            style={{
              fontSize: titleSize(title),
              fontWeight: 700,
              lineHeight: 1.05,
              letterSpacing: "-0.02em",
            }}
          >
            {title}
          </span>
          {when ? (
            <span style={{ fontSize: 32, color: FOUNDATIONS.ink }}>{when}</span>
          ) : null}
          {venue ? (
            <span style={{ fontSize: 28, color: FOUNDATIONS.ink2 }}>
              {clipText(venue, 40)}
            </span>
          ) : null}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <img
            src={mark}
            alt=""
            width={44}
            height={44}
            style={{ borderRadius: 10 }}
          />
          <span
            style={{ fontSize: 22, lineHeight: 1.3, color: FOUNDATIONS.ink2 }}
          >
            {source}
          </span>
        </div>
      </div>
    </div>,
    SHARE_CARD_SIZE,
  );
}
