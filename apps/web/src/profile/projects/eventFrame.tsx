"use client";

import { HalftoneDots } from "@paper-design/shaders-react";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { z } from "zod";

import n from "./eventFrame.module.css";
import { failed } from "./frame";
import {
  blankNight,
  draftMissing,
  draftStartsAt,
  readDrafts,
  saveDrafts,
  SPOT_MINUTES,
  type NightDraft,
} from "./nights";
import styles from "./projects.module.css";

import { Link } from "@/components/common/Link";
import { say } from "@/components/patterns/Say/say";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { NativeSelect } from "@/components/ui/Select";
import { EmailDoorField } from "@/emailDoor/EmailDoorField";
import { buildCalendarFeed } from "@/events/calendarFeed";
import {
  heldSpots,
  LineupError,
  readLineup,
  rememberSpots,
  type LineupView,
} from "@/events/lineupClient";
import {
  lineupName,
  posterWhen,
  SILO_PHOTO,
  spotClock,
  type NightFacts,
} from "@/events/nightPoster";
import { getIdToken } from "@/lib/http/getIdToken";
import { PUBLIC_SITE_URL } from "@/lib/publicPages";
import { cn } from "@/lib/utils";
import type { FloorEvent } from "@/profile/projectsHomeContracts";
import { FOUNDATIONS } from "@/tokens/foundations";

/*
 * A night is a frame on the same canvas as the projects: a poster whose name,
 * day and place are edited where they show, and an inspector that pushes it
 * (a story image, its link card, a calendar file). It stays a draft in this
 * browser until its host sends it for review through the request every host
 * makes; nothing about it is public until that is approved (ADR 0008).
 */

const requestSchema = z.object({
  eventId: z.string(),
  name: z.string(),
  when: z.string(),
  status: z.enum(["waiting", "live", "declined"]),
  note: z.string().nullable(),
  startsAt: z.string().nullable().default(null),
  venue: z.string().default(""),
  hostName: z.string().default(""),
  description: z.string().default(""),
  slotMinutes: z.number().nullable().default(null),
  projectId: z.string().nullable().default(null),
});
export type HostRequestView = z.infer<typeof requestSchema>;
const requestsSchema = z.object({ requests: z.array(requestSchema) });

const openNightSchema = z.object({
  eventId: z.string(),
  name: z.string(),
  host: z.string(),
  venue: z.string(),
  startsAt: z.string(),
  slotMinutes: z.number(),
  taken: z.number(),
  open: z.boolean(),
  yours: z.boolean(),
  path: z.string(),
});
export type OpenNight = z.infer<typeof openNightSchema>;
const spotSchema = z.object({
  projectId: z.string(),
  eventId: z.string(),
  entryId: z.string(),
  position: z.number(),
  about: z.string(),
});
export type ProjectSpot = z.infer<typeof spotSchema>;
const spotsSchema = z.object({
  nights: z.array(openNightSchema),
  spots: z.array(spotSchema),
});
const errorSchema = z.object({ error: z.string() });

/** A night on the canvas: a draft here, or a request its host sent. */
export type Night =
  | { readonly kind: "draft"; readonly id: string; readonly draft: NightDraft }
  | {
      readonly kind: "request";
      readonly id: string;
      readonly request: HostRequestView;
    };

type Status = "draft" | "waiting" | "live" | "declined";

/** What a night says, whichever way it is held. */
export function nightFacts(night: Night) {
  if (night.kind === "draft") {
    const { draft } = night;
    return {
      title: draft.title,
      startsAt: draftStartsAt(draft),
      venue: draft.place,
      description: draft.description,
      slotMinutes: draft.slotMinutes as number | null,
      hostName: draft.hostName,
      projectId: draft.projectId,
      status: "draft" as Status,
      eventId: null as string | null,
      note: null as string | null,
    };
  }
  const { request } = night;
  return {
    title: request.name,
    startsAt: request.startsAt,
    venue: request.venue,
    description: request.description,
    slotMinutes: request.slotMinutes,
    hostName: request.hostName,
    projectId: request.projectId,
    status: request.status as Status,
    eventId: request.status === "live" ? request.eventId : null,
    note: request.note,
  };
}

const STATUS_WORD: Readonly<Record<Status, string>> = {
  draft: "Draft",
  waiting: "Waiting for review",
  live: "Live",
  declined: "Not listed",
};

async function authed(path: string, init?: RequestInit): Promise<Response> {
  const token = await getIdToken().catch(() => null);
  const headers = new Headers({ "content-type": "application/json" });
  if (token) {
    headers.set("authorization", `Bearer ${token}`);
  }
  return fetch(path, { cache: "no-store", ...init, headers });
}

async function saidError(response: Response): Promise<string> {
  const said = errorSchema.safeParse(await response.json().catch(() => null));
  return said.success ? said.data.error : "That didn’t go through. Try again.";
}

/**
 * Every night this person has on the canvas, the native nights coming up
 * that a project can take a spot on, and the spots their projects hold.
 */
export function useNights(uid: string | null, hostName: string) {
  const [drafts, setDrafts] = useState<NightDraft[]>([]);
  const [requests, setRequests] = useState<HostRequestView[]>([]);
  const [open, setOpen] = useState<OpenNight[]>([]);
  const [spots, setSpots] = useState<ProjectSpot[]>([]);
  const [sending, setSending] = useState<string | null>(null);

  useEffect(() => setDrafts(readDrafts()), []);

  const reload = useCallback(async () => {
    if (!uid) {
      setRequests([]);
      setOpen([]);
      setSpots([]);
      return;
    }
    const [parsedMine, parsedNights] = await Promise.all([
      authed("/api/events/host")
        .then(async (response) =>
          requestsSchema.safeParse(await response.json()),
        )
        .catch(() => requestsSchema.safeParse(null)),
      authed("/api/events/spots")
        .then(async (response) => spotsSchema.safeParse(await response.json()))
        .catch(() => spotsSchema.safeParse(null)),
    ]);
    if (parsedMine.success) {
      // Only nights with a lineup on their own page belong on the canvas.
      setRequests(
        parsedMine.data.requests.filter((each) => each.slotMinutes !== null),
      );
    }
    if (parsedNights.success) {
      setOpen(parsedNights.data.nights);
      setSpots(parsedNights.data.spots);
    }
  }, [uid]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const write = useCallback(
    (change: (now: NightDraft[]) => NightDraft[]) =>
      setDrafts((now) => {
        const next = change(now);
        saveDrafts(next);
        return next;
      }),
    [],
  );

  const add = useCallback(
    (seed: Partial<NightDraft> = {}) => {
      const id = `night-${Date.now().toString(36)}`;
      write((now) => [{ ...blankNight(id, hostName), ...seed, id }, ...now]);
      return id;
    },
    [write, hostName],
  );

  const change = useCallback(
    (id: string, patch: Partial<NightDraft>) =>
      write((now) =>
        now.map((draft) => (draft.id === id ? { ...draft, ...patch } : draft)),
      ),
    [write],
  );

  const discard = useCallback(
    (id: string) => write((now) => now.filter((draft) => draft.id !== id)),
    [write],
  );

  /** Through the same request every host makes: reviewed, then live. */
  const send = useCallback(
    async (draft: NightDraft): Promise<string | null> => {
      const filled = { ...draft, hostName: draft.hostName || hostName };
      const missing = draftMissing(filled);
      const startsAt = draftStartsAt(filled);
      if (missing || !startsAt) {
        failed(missing ?? "Pick a day and a time.");
        return null;
      }
      setSending(draft.id);
      try {
        const response = await authed("/api/events/host", {
          method: "POST",
          body: JSON.stringify({
            title: filled.title.trim(),
            description: filled.description.trim(),
            hostName: filled.hostName.trim(),
            startsAt,
            endsAt: null,
            venue: filled.place.trim(),
            lineup: { slotMinutes: filled.slotMinutes },
            url: null,
            projectId: filled.projectId,
          }),
        });
        if (!response.ok) {
          failed(await saidError(response));
          return null;
        }
        const sent = z
          .object({ eventId: z.string() })
          .safeParse(await response.json().catch(() => null));
        discard(draft.id);
        say({
          look: "toast",
          text: "Sent for review. It’s read by the end of the day.",
          irreversible: true,
        });
        await reload();
        return sent.success ? sent.data.eventId : null;
      } finally {
        setSending(null);
      }
    },
    [discard, reload, hostName],
  );

  const nights = useMemo<Night[]>(
    () => [
      ...drafts.map((draft): Night => ({ kind: "draft", id: draft.id, draft })),
      ...requests.map(
        (request): Night => ({
          kind: "request",
          id: request.eventId,
          request,
        }),
      ),
    ],
    [drafts, requests],
  );

  return {
    nights,
    open,
    spots,
    sending,
    add,
    change,
    discard,
    send,
    reload,
  };
}

/**
 * Taking a spot with the project named on the server. The lineup route reads
 * the project's own name and link; what's typed here is only its shape.
 */
async function takeAsProject(eventId: string, projectId: string, name: string) {
  const response = await authed(
    `/api/events/${encodeURIComponent(eventId)}/lineup`,
    {
      method: "POST",
      body: JSON.stringify({
        name: lineupName(name),
        link: "",
        website: "",
        projectId,
      }),
    },
  );
  if (!response.ok) {
    throw new LineupError(await saidError(response));
  }
  return z
    .object({ id: z.string(), token: z.string() })
    .parse(await response.json());
}

/** The live lineup of a night that's approved; null before then. */
export function useLineup(eventId: string | null) {
  const [lineup, setLineup] = useState<LineupView | null>(null);
  useEffect(() => {
    if (!eventId) {
      setLineup(null);
      return;
    }
    let live = true;
    void readLineup(eventId)
      .then((view) => live && setLineup(view))
      .catch(() => live && setLineup(null));
    return () => {
      live = false;
    };
  }, [eventId]);
  return lineup;
}

/** The elevators as a halftone across the poster, drawn in the browser only. */
function Plate() {
  const [image, setImage] = useState<string | null>(null);
  useEffect(() => {
    setImage(new URL(SILO_PHOTO.src, window.location.origin).href);
  }, []);
  return (
    <div className={n["plate"]} aria-hidden="true">
      {image ? (
        <HalftoneDots
          className={n["dots"]}
          image={image}
          fit="cover"
          colorFront={FOUNDATIONS.ink}
          colorBack={FOUNDATIONS.card}
          type="classic"
          grid="hex"
          size={0.22}
          radius={1.1}
          contrast={0.55}
          grainMixer={0.15}
          grainOverlay={0.08}
        />
      ) : null}
    </div>
  );
}

/** The day and time as the poster's chip; tapping it opens the picker. */
function WhenChip({
  value,
  label,
  editable,
  onChange,
}: {
  value: string;
  label: string;
  editable: boolean;
  onChange: (day: string, time: string) => void;
}) {
  const field = useRef<HTMLInputElement>(null);
  if (!editable) {
    return <span className={n["when"]}>{label || "No date"}</span>;
  }
  return (
    <span className={n["whenWrap"]}>
      <Button
        type="button"
        variant="ghost"
        size="xs"
        className={n["when"]}
        data-empty={label ? undefined : ""}
        onClick={() => {
          try {
            field.current?.showPicker();
          } catch {
            field.current?.focus();
          }
        }}
      >
        {label || "Pick a day and time"}
      </Button>
      <Input
        ref={field}
        variant="surface"
        type="datetime-local"
        className={n["whenField"]}
        aria-label="Day and time"
        value={value}
        onChange={(event) => {
          const [day = "", time = ""] = event.target.value.split("T");
          onChange(day, time.slice(0, 5));
        }}
      />
    </span>
  );
}

/**
 * The night as a poster: day, name and place edited where they show, the
 * lineup as it stands, and the one button that sends it for review.
 */
export function NightPoster({
  night,
  number,
  signedIn,
  sending,
  onChange,
  onSend,
  onDiscard,
}: {
  night: Night;
  number: string;
  signedIn: boolean;
  sending: boolean;
  onChange: (patch: Partial<NightDraft>) => void;
  onSend: () => void;
  onDiscard: () => void;
}) {
  const facts = nightFacts(night);
  const editable = night.kind === "draft";
  const lineup = useLineup(facts.eventId);
  const slot = facts.slotMinutes ?? 5;
  const entries = lineup?.entries ?? [];
  const rows = Math.max(3, Math.min(entries.length + 1, 6));
  const when = facts.startsAt ? posterWhen(facts.startsAt) : "";
  const local =
    night.kind === "draft" && night.draft.day && night.draft.time
      ? `${night.draft.day}T${night.draft.time}`
      : "";
  return (
    <article
      className={cn(styles["frame"], n["night"])}
      aria-label={facts.title || "A new night"}
    >
      <p className={styles["label"]}>
        <b>{facts.title || "New night"}</b>
        <span>
          {number} · {STATUS_WORD[facts.status]} · you host
        </span>
      </p>
      <div
        // The label drags the poster; everything on it is edited in place.
        className={cn("nodrag", styles["body"], n["poster"])}
        data-draft={editable ? "" : undefined}
      >
        <Plate />
        <div className={n["top"]}>
          <WhenChip
            value={local}
            label={when}
            editable={editable}
            onChange={(day, time) => onChange({ day, time })}
          />
          <a
            href={SILO_PHOTO.href}
            className={n["credit"]}
            rel="noopener noreferrer"
            target="_blank"
          >
            HAER NY-239 · Public domain
          </a>
        </div>
        {editable ? (
          <Input
            variant="surface"
            className={n["title"]}
            aria-label="Name the night"
            placeholder="Name the night"
            maxLength={160}
            value={facts.title}
            onChange={(event) => onChange({ title: event.target.value })}
          />
        ) : (
          <h2 className={n["title"]}>
            {facts.eventId ? (
              <Link href={`/events/${facts.eventId}`} className="nodrag">
                {facts.title}
              </Link>
            ) : (
              facts.title
            )}
          </h2>
        )}
        <div className={n["where"]}>
          {editable ? (
            <Input
              variant="surface"
              className={n["place"]}
              aria-label="Where it happens"
              placeholder="Where it happens"
              list="night-places"
              maxLength={160}
              value={facts.venue}
              onChange={(event) => onChange({ place: event.target.value })}
            />
          ) : (
            <span className={n["place"]}>{facts.venue}</span>
          )}
          {facts.venue.trim().toLowerCase() === "469 franklin" ? (
            <span className={n["fine"]}>· independently operated</span>
          ) : null}
        </div>
        {editable ? (
          <Input
            variant="surface"
            className={n["about"]}
            aria-label="What happens"
            placeholder="What happens, in a line: five-minute demos, then drinks"
            maxLength={2000}
            value={facts.description}
            onChange={(event) => onChange({ description: event.target.value })}
          />
        ) : facts.description ? (
          <p className={n["about"]}>{facts.description}</p>
        ) : null}

        <section className={n["lineup"]} aria-label="Lineup">
          <p className={n["lineupHead"]}>
            <span>Lineup · {slot} min spots</span>
            <span>
              {facts.eventId ? `${entries.length} taken` : "opens when live"}
            </span>
          </p>
          <ol>
            {Array.from({ length: rows }, (_, index) => {
              const entry = entries[index];
              return (
                <li
                  key={entry?.id ?? `open-${index}`}
                  data-taken={entry ? "" : undefined}
                >
                  <span className={n["seat"]}>
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <span className={n["who"]}>
                    {entry ? (
                      <>
                        <b>{entry.name}</b>
                        {entry.link ? (
                          <small>{shortLink(entry.link)}</small>
                        ) : null}
                      </>
                    ) : (
                      "Open"
                    )}
                  </span>
                  <span className={n["clock"]}>
                    {facts.startsAt
                      ? spotClock(facts.startsAt, index, slot)
                      : "—"}
                  </span>
                </li>
              );
            })}
          </ol>
        </section>

        <div className={n["foot"]}>
          {facts.status === "draft" ? (
            signedIn ? (
              <>
                <Button
                  status={sending ? "pending" : "idle"}
                  working="Sending"
                  onClick={onSend}
                >
                  Send for review
                </Button>
                <p className={n["promise"]}>
                  Read by the end of the day. Then it’s on Events and anyone can
                  take a spot.
                </p>
              </>
            ) : (
              <div className={n["door"]}>
                <EmailDoorField
                  actionLabel="Sign in to send it for review"
                  returnTo="/projects"
                  sentNote="Open the link and this night is here, ready to send."
                />
              </div>
            )
          ) : (
            <p className={n["promise"]} data-status={facts.status}>
              {facts.status === "waiting"
                ? "Waiting for review today. Nothing about it is public yet."
                : facts.status === "live"
                  ? "Live on Events. Anyone can take a spot on its page."
                  : `Not listed${facts.note ? `: ${facts.note}` : "."}`}
            </p>
          )}
          {editable ? (
            <Button variant="ghost" size="xs" onClick={onDiscard}>
              Discard
            </Button>
          ) : null}
        </div>
      </div>
      <datalist id="night-places">
        {["469 Franklin", "Seneca One", "Central Library"].map((place) => (
          <option key={place} value={place} />
        ))}
      </datalist>
    </article>
  );
}

function shortLink(link: string): string {
  try {
    const url = new URL(link);
    return `${url.host.replace(/^www\./u, "")}${url.pathname === "/" ? "" : url.pathname}`;
  } catch {
    return link;
  }
}

function download(name: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function fileName(title: string): string {
  return (
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/gu, "-")
      .replace(/^-|-$/gu, "") || "night"
  );
}

/** The night as a calendar file, from its own facts and the shared writer. */
function calendarFile(facts: ReturnType<typeof nightFacts>, id: string) {
  if (!facts.startsAt) {
    return null;
  }
  const start = new Date(facts.startsAt);
  const day = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
  }).format(start);
  const parts = new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "numeric",
    hourCycle: "h23",
    timeZone: "America/New_York",
  }).formatToParts(start);
  const minutes =
    Number(parts.find((part) => part.type === "hour")?.value ?? 0) * 60 +
    Number(parts.find((part) => part.type === "minute")?.value ?? 0);
  const url = facts.eventId
    ? `${PUBLIC_SITE_URL}/events/${facts.eventId}`
    : `${PUBLIC_SITE_URL}/events`;
  return buildCalendarFeed(
    [
      {
        id,
        name: facts.title,
        dateOrCadence: day,
        host: facts.hostName,
        venue: facts.venue,
        sourceUrl: url,
        startDate: day,
        // A start with no stated end: the calendar holds the moment it starts.
        timing: {
          startDate: day,
          endDate: day,
          startMinutes: minutes,
          endMinutes: minutes,
        },
        occurrenceDates: [day],
      },
    ],
    day,
    new Date().toISOString(),
    facts.title,
  );
}

/** One fact row in the inspector, its control on the right. */
function Fact({
  label,
  stack = false,
  children,
}: {
  label: string;
  stack?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={n["fact"]} data-stack={stack ? "" : undefined}>
      <span className={n["factLabel"]}>{label}</span>
      {children}
    </div>
  );
}

/**
 * The selected night in the inspector: its facts, and Push it (a story image
 * to post, its link card and a calendar file), each built from the night's
 * own facts and nothing else.
 */
export function NightInspector({
  night,
  number,
  projects,
  onChange,
}: {
  night: Night;
  number: string;
  projects: readonly { id: string; name: string }[];
  onChange: (patch: Partial<NightDraft>) => void;
}) {
  const facts = nightFacts(night);
  const editable = night.kind === "draft";
  const [story, setStory] = useState<{ url: string; key: string } | null>(null);
  const [making, setMaking] = useState(false);
  // The night whose link card isn't served yet.
  const [cardMissing, setCardMissing] = useState<string | null>(null);
  const storyKey = JSON.stringify([
    facts.title,
    facts.startsAt,
    facts.venue,
    facts.slotMinutes,
    facts.eventId,
  ]);
  const ready = Boolean(
    facts.title.trim() && facts.startsAt && facts.venue.trim(),
  );
  useEffect(
    () => () => {
      if (story) {
        URL.revokeObjectURL(story.url);
      }
    },
    [story],
  );

  const makeStory = async () => {
    if (!facts.startsAt) {
      return;
    }
    setMaking(true);
    try {
      const body: NightFacts = {
        title: facts.title.trim(),
        startsAt: facts.startsAt,
        venue: facts.venue.trim(),
        slotMinutes: facts.slotMinutes,
        eventId: facts.eventId,
      };
      const response = await authed("/api/events/story", {
        method: "POST",
        body: JSON.stringify(body),
      });
      if (!response.ok) {
        failed(await saidError(response));
        return;
      }
      const blob = await response.blob();
      setStory({ url: URL.createObjectURL(blob), key: storyKey });
      download(`${fileName(facts.title)}-story.png`, blob);
    } finally {
      setMaking(false);
    }
  };

  const link = facts.eventId
    ? `${PUBLIC_SITE_URL}/events/${facts.eventId}`
    : null;
  const copy = () => {
    if (!link) {
      return;
    }
    void navigator.clipboard.writeText(link).then(
      () => say({ look: "toast", text: "Link copied.", irreversible: true }),
      () => failed("Select it and copy instead"),
    );
  };
  const ics = () => {
    const file = calendarFile(facts, night.id);
    if (file) {
      download(
        `${fileName(facts.title)}.ics`,
        new Blob([file], { type: "text/calendar" }),
      );
    }
  };

  return (
    <>
      <section className={styles["pane"]}>
        <h2 className={styles["paneTitle"]}>
          {number} · {facts.title || "New night"}
        </h2>
        <Fact label="When">
          <span className={n["factValue"]}>
            {facts.startsAt ? posterWhen(facts.startsAt) : "Tap the date chip"}
          </span>
        </Fact>
        <Fact label="Where">
          <span className={n["factValue"]}>{facts.venue || "—"}</span>
        </Fact>
        <Fact label="Host">
          {editable ? (
            <Input
              className={n["factInput"]}
              aria-label="Hosted by"
              maxLength={80}
              value={facts.hostName}
              onChange={(event) => onChange({ hostName: event.target.value })}
            />
          ) : (
            <span className={n["factValue"]}>{facts.hostName}</span>
          )}
        </Fact>
        {projects.length > 0 ? (
          <Fact label="For">
            {editable ? (
              <NativeSelect
                className={n["factInput"]}
                aria-label="Hosted for a project"
                value={facts.projectId ?? ""}
                onChange={(event) =>
                  onChange({ projectId: event.target.value || null })
                }
              >
                <option value="">No project</option>
                {projects.map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.name}
                  </option>
                ))}
              </NativeSelect>
            ) : (
              <span className={n["factValue"]}>
                {projects.find((project) => project.id === facts.projectId)
                  ?.name ?? "No project"}
              </span>
            )}
          </Fact>
        ) : null}
        <Fact label="Spots" stack={editable}>
          {editable ? (
            <SegmentedControl
              label="Minutes per spot"
              className={n["spots"]}
              options={SPOT_MINUTES.map((minutes) => ({
                value: String(minutes),
                label: `${minutes}m`,
              }))}
              value={String(facts.slotMinutes ?? 5)}
              onValueChange={(value) =>
                onChange({ slotMinutes: Number(value) })
              }
            />
          ) : (
            <span className={n["factValue"]}>{facts.slotMinutes} min</span>
          )}
        </Fact>
        <p className={styles["quiet"]}>
          {facts.status === "draft"
            ? "Only you see this until it’s approved."
            : facts.status === "live"
              ? "On Events, with its lineup open."
              : STATUS_WORD[facts.status]}
        </p>
      </section>

      <section className={styles["pane"]}>
        <h3 className={styles["paneHead"]}>Push it</h3>
        <div className={n["push"]}>
          <figure className={n["story"]}>
            {story && story.key === storyKey ? (
              <img src={story.url} alt={`The story for ${facts.title}`} />
            ) : (
              <div className={n["storyMock"]} aria-hidden="true">
                <span className={n["storyWhen"]}>
                  {facts.startsAt ? posterWhen(facts.startsAt) : ""}
                </span>
                <b>{facts.title || "Your night"}</b>
                <span>{facts.venue}</span>
              </div>
            )}
            <figcaption>Story · 1080×1920</figcaption>
          </figure>
          <div className={n["pushSide"]}>
            <figure className={n["card"]}>
              {facts.eventId && cardMissing !== facts.eventId ? (
                <img
                  src={`/events/${facts.eventId}/opengraph-image`}
                  alt={`Link card for ${facts.title}`}
                  // Approved but not on Events yet: draw it from the facts.
                  onError={() => setCardMissing(facts.eventId)}
                />
              ) : (
                <div className={n["cardMock"]} aria-hidden="true">
                  <b>{facts.title || "Your night"}</b>
                  <span>{facts.venue}</span>
                </div>
              )}
              <figcaption>Link card</figcaption>
            </figure>
            <Button
              variant="secondary"
              size="sm"
              disabled={!ready}
              status={making ? "pending" : "idle"}
              working="Drawing"
              onClick={() => void makeStory()}
            >
              Story image
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={!facts.startsAt}
              onClick={ics}
            >
              .ics
            </Button>
          </div>
        </div>
        <div className={styles["inline"]}>
          <Input
            readOnly
            aria-label="The night's link"
            value={link ?? "Its link works once it’s live"}
            disabled={!link}
          />
          <Button variant="secondary" size="sm" disabled={!link} onClick={copy}>
            Copy
          </Button>
        </div>
        <p className={styles["quiet"]}>
          {link
            ? "Each spot on its page links the project that took it."
            : "Works once it’s live. The story image and calendar file are yours now."}
        </p>
      </section>
    </>
  );
}

/**
 * A project's nights: the spots it holds, the nights it hosts, and the native
 * nights coming up it can take a spot on. Imported events have no lineup
 * here, so they only open.
 */
export function SpotsPane({
  project,
  open,
  spots,
  hosting,
  imported = [],
  onTaken,
}: {
  project: { id: string; name: string };
  open: readonly OpenNight[];
  spots: readonly ProjectSpot[];
  hosting: readonly HostRequestView[];
  imported?: readonly FloorEvent[];
  onTaken: () => void;
}) {
  const [working, setWorking] = useState<string | null>(null);
  const held = spots.filter((spot) => spot.projectId === project.id);
  const heldIds = new Set(held.map((spot) => spot.eventId));
  const takeable = open.filter(
    (night) => night.open && !heldIds.has(night.eventId),
  );
  const nativeIds = new Set(open.map((night) => night.eventId));
  const elsewhere = imported.filter((event) => !nativeIds.has(event.id));
  const named = (eventId: string) =>
    open.find((night) => night.eventId === eventId);

  const take = async (eventId: string) => {
    setWorking(eventId);
    try {
      const spot = await takeAsProject(eventId, project.id, project.name);
      rememberSpots(eventId, [...heldSpots(eventId), spot]);
      say({
        look: "toast",
        text: `${project.name} has a spot.`,
        irreversible: true,
      });
      onTaken();
    } catch (error) {
      failed(
        error instanceof LineupError ? error.message : "Couldn’t take it.",
      );
    } finally {
      setWorking(null);
    }
  };

  return (
    <section className={styles["pane"]}>
      <h3 className={styles["paneHead"]}>Nights</h3>
      {held.length > 0 || hosting.length > 0 ? (
        <ul className={cn(styles["list"], n["nights"])} aria-label="Its nights">
          {held.map((spot) => {
            const night = named(spot.eventId);
            return (
              <li key={spot.entryId}>
                <span>
                  {night?.name ?? "A night"}
                  <small>
                    Spot {String(spot.position).padStart(2, "0")} · about{" "}
                    {spot.about}
                    {night ? ` · ${shortDay(night.startsAt)}` : ""}
                  </small>
                </span>
                <ButtonLink
                  href={night?.path ?? `/events/${spot.eventId}`}
                  variant="ghost"
                  size="xs"
                >
                  Open
                </ButtonLink>
              </li>
            );
          })}
          {hosting.map((request) => (
            <li key={request.eventId}>
              <span>
                {request.name}
                <small>
                  Hosts ·{" "}
                  {request.startsAt ? shortDay(request.startsAt) : request.when}{" "}
                  · {STATUS_WORD[request.status].toLowerCase()}
                </small>
              </span>
              {request.status === "live" ? (
                <ButtonLink
                  href={`/events/${request.eventId}`}
                  variant="ghost"
                  size="xs"
                >
                  Open
                </ButtonLink>
              ) : (
                <span className={styles["figure"]}>
                  {request.status === "waiting" ? "review" : "—"}
                </span>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className={styles["quiet"]}>
          No spots yet. Take one and {project.name} shows on that night’s
          lineup, linked.
        </p>
      )}
      {takeable.length > 0 || elsewhere.length > 0 ? (
        <ul
          className={cn(styles["list"], n["nights"])}
          aria-label="Take a spot"
        >
          {takeable.map((night) => (
            <li key={night.eventId}>
              <span>
                {night.name}
                <small>
                  {shortDay(night.startsAt)} · {night.venue} ·{" "}
                  {night.yours ? "yours" : night.host}
                </small>
              </span>
              <Button
                variant="outline"
                size="xs"
                disabled={working !== null}
                status={working === night.eventId ? "pending" : "idle"}
                working="Taking"
                onClick={() => void take(night.eventId)}
              >
                Take a spot
              </Button>
            </li>
          ))}
          {elsewhere.map((event) => (
            <li key={event.id}>
              <span>
                {event.name}
                <small>{event.host} · signs up on its own site</small>
              </span>
              <ButtonLink href={event.path} variant="ghost" size="xs">
                Open
              </ButtonLink>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

/** "Thu Dec 17" in Buffalo. */
function shortDay(iso: string): string {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "America/New_York",
  })
    .format(new Date(iso))
    .replace(",", "");
}
