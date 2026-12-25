import { readFile } from "node:fs/promises";
import path from "node:path";

import { ImageResponse } from "next/og";
import sharp from "sharp";

import { cleanEventName, titleVenue } from "./eventPageMeta";

import { eventDayLabel, eventStartLabel } from "@/events/eventLabels";
import { eventUpcomingDate } from "@/events/publicIndex";
import { readEventContext } from "@/events/readContext";
import { eventOrganizerUrl } from "@/events/topicPages";
import { venuePhoto } from "@/events/venuePhoto";
import { clipText, SHARE_CARD_SIZE, shareImageCache } from "@/lib/shareCard";
import { landmarkPhoto } from "@/places/photos";
import { eventView } from "@/surfaces/events";
import { FOUNDATIONS } from "@/tokens/foundations";

export const runtime = "nodejs";
export const alt = "Event in Buffalo on Buffalo Projects";
export const size = SHARE_CARD_SIZE;
// Half this card is a photo: about 300 KB as the PNG the renderer draws, a
// sixth of that as a JPEG. The cards that are only text stay PNG.
export const contentType = "image/jpeg";
// Rendered once per eventId and cached like the page beside it, not drawn
// again on every unfurl: each render is server time billed by the second.
export const revalidate = 3600;

/** Nothing is prebuilt; an empty list keeps the card cached (ISR) on demand. */
export function generateStaticParams(): Array<{ eventId: string }> {
  return [];
}

const PHOTO_WIDTH = 560;

/** The picture types the card renderer reads: JPEG and PNG, not WebP. */
function imageType(file: string): string | null {
  const extension = path.extname(file).toLowerCase();
  if (extension === ".png") {
    return "image/png";
  }
  return extension === ".jpg" || extension === ".jpeg" ? "image/jpeg" : null;
}

async function publicFile(file: string, type: string): Promise<string> {
  const bytes = await readFile(path.join(process.cwd(), "public", file));
  return `data:${type};base64,${bytes.toString("base64")}`;
}

function titleSize(title: string): number {
  return title.length <= 24 ? 68 : title.length <= 44 ? 56 : 46;
}

/**
 * The event as its link preview: its host's own picture on the left (else
 * the venue's photo, else the grain elevators), and on the right its name,
 * its day and start, its venue, and whose calendar said so. Every fact is
 * the event's own.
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
  const view = record ? eventView(record) : null;
  const date = record
    ? (eventUpcomingDate(record, context.today) ??
      record.occurrenceDates[0] ??
      null)
    : null;
  const start = view && date ? eventStartLabel(view.dateOrCadence, date) : null;
  const photo =
    (record ? venuePhoto(record) : null) ?? landmarkPhoto("grain-elevators");
  // A WebP cover falls back to the place.
  const ownType = record?.imagePath ? imageType(record.imagePath) : null;
  const own =
    record?.imagePath && ownType
      ? { file: record.imagePath, type: ownType }
      : null;
  const [picture, mark] = await Promise.all([
    own ? publicFile(own.file, own.type) : publicFile(photo.src, "image/jpeg"),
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
    : eventOrganizerUrl(record) === null
      ? `Posted by ${clipText(record.host, 40)}`
      : `From ${clipText(record.host, 40)}’s own ${record.feedId === null ? "page" : "calendar"}`;

  const card = new ImageResponse(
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
          src={picture}
          alt=""
          width={PHOTO_WIDTH}
          height={630}
          style={{ width: PHOTO_WIDTH, height: 630, objectFit: "cover" }}
        />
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
  const jpeg = await sharp(await card.arrayBuffer())
    // Full color detail, so a host's poster keeps its colored lettering clean.
    .jpeg({ quality: 82, mozjpeg: true, chromaSubsampling: "4:4:4" })
    .toBuffer();
  return new Response(new Uint8Array(jpeg), {
    headers: { "Content-Type": contentType, ...shareImageCache(revalidate) },
  });
}
