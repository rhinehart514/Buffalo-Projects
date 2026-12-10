import { readFile } from "node:fs/promises";
import path from "node:path";

import { ImageResponse } from "next/og";

import {
  type NightFacts,
  nightFactsSchema,
  posterWhen,
  SILO_PHOTO,
} from "@/events/nightPoster";
import { parseJsonBody } from "@/lib/http/body";
import { verifyNetworkSubject } from "@/lib/http/networkAuth";
import { enforce } from "@/lib/http/rateLimit";
import { clipText, shareCardPhoto } from "@/lib/shareCard";
import { FOUNDATIONS } from "@/tokens/foundations";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const STORY = { width: 1080, height: 1920 } as const;

function refuse(error: string, status: number): Response {
  return Response.json(
    { error },
    { status, headers: { "Cache-Control": "private, no-store" } },
  );
}

/** The elevators from the app's own files, or over HTTP where those aren't. */
async function elevators(request: Request): Promise<string | null> {
  try {
    const bytes = await readFile(
      path.join(process.cwd(), "public", SILO_PHOTO.src),
    );
    return `data:image/jpeg;base64,${bytes.toString("base64")}`;
  } catch {
    return shareCardPhoto(new URL(SILO_PHOTO.src, request.url).href);
  }
}

/**
 * The fade from the paper into the photo, as bands of the paper color. Satori
 * fades "transparent" through black, so no gradient here ends in it.
 */
const FADE = Array.from({ length: 10 }, (_, band) => 1 - band / 10);

/**
 * POST /api/events/story: a night as a 1080x1920 story image, for its host
 * to post. Only the night's own facts are drawn, over the grain elevators
 * with their credit in view. Signed in only, and only ever returned to the
 * person who asked: a draft's image is theirs, not a public page.
 */
export async function POST(request: Request) {
  const uid = (await verifyNetworkSubject(request))?.uid ?? null;
  if (!uid) {
    return refuse("Sign in to make a story image.", 401);
  }
  const limited = await enforce("api.event-story", `uid:${uid}`);
  if (limited) {
    return limited;
  }
  let night: NightFacts;
  try {
    night = await parseJsonBody(request, nightFactsSchema, { maxBytes: 4000 });
  } catch {
    return refuse("Give the night a name, a time and a place first.", 400);
  }
  const photo = await elevators(request);
  const address = night.eventId
    ? `buffaloprojects.com/events/${night.eventId}`
    : "buffaloprojects.com/events";
  const title = clipText(night.title, 60);
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        background: FOUNDATIONS.canvas,
        color: FOUNDATIONS.ink,
        position: "relative",
      }}
    >
      {photo ? (
        <img
          src={photo}
          alt=""
          width={1080}
          height={1100}
          style={{
            position: "absolute",
            left: 0,
            bottom: 0,
            width: 1080,
            height: 1100,
            objectFit: "cover",
            opacity: 0.9,
          }}
        />
      ) : null}
      {/* A dot screen over the photo, and a fade up into the paper. */}
      <div
        style={{
          position: "absolute",
          left: 0,
          bottom: 0,
          width: 1080,
          height: 1100,
          display: "flex",
          backgroundImage: `radial-gradient(circle at center, ${FOUNDATIONS.canvas} 34%, transparent 34%)`,
          backgroundSize: "12px 12px",
          backgroundRepeat: "repeat",
        }}
      />
      {FADE.map((opacity, band) => (
        <div
          key={band}
          style={{
            position: "absolute",
            left: 0,
            top: 820 + band * 40,
            width: 1080,
            height: 40,
            display: "flex",
            background: FOUNDATIONS.canvas,
            opacity,
          }}
        />
      ))}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          padding: "120px 88px 0",
          gap: 40,
          position: "relative",
        }}
      >
        <div style={{ display: "flex" }}>
          <span
            style={{
              background: FOUNDATIONS.ink,
              color: FOUNDATIONS.canvas,
              fontSize: 40,
              letterSpacing: "0.06em",
              padding: "12px 24px",
              borderRadius: 10,
            }}
          >
            {posterWhen(night.startsAt)}
          </span>
        </div>
        <h1
          style={{
            margin: 0,
            fontSize: title.length > 24 ? 112 : 150,
            lineHeight: 0.95,
            fontWeight: 700,
            letterSpacing: "-0.03em",
          }}
        >
          {title}
        </h1>
        <span
          style={{
            fontSize: 40,
            letterSpacing: "0.08em",
            textTransform: "uppercase",
            color: FOUNDATIONS.ink2,
          }}
        >
          {clipText(night.venue, 40)}
          {night.slotMinutes ? ` · ${night.slotMinutes}-min spots` : ""}
        </span>
      </div>
      <div
        style={{
          position: "absolute",
          left: 88,
          right: 88,
          bottom: 96,
          display: "flex",
          flexDirection: "column",
          gap: 18,
        }}
      >
        <span
          style={{
            display: "flex",
            alignSelf: "flex-start",
            background: FOUNDATIONS.canvas,
            fontSize: 38,
            padding: "14px 24px",
            borderRadius: 10,
          }}
        >
          {night.slotMinutes ? `Take a spot · ${address}` : address}
        </span>
        <span
          style={{
            display: "flex",
            alignSelf: "flex-start",
            background: FOUNDATIONS.canvas,
            color: FOUNDATIONS.ink2,
            fontSize: 24,
            padding: "8px 14px",
            borderRadius: 8,
          }}
        >
          {`${SILO_PHOTO.credit} · ${SILO_PHOTO.source}`}
        </span>
      </div>
    </div>,
    {
      ...STORY,
      headers: { "Cache-Control": "private, no-store" },
    },
  );
}
