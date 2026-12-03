"use client";

// An attendance mark does not replace the organizer's own registration.

import { useCallback, useEffect, useState, useRef } from "react";

import { currentIdToken, watchSignedIn } from "./clientAuth";
import {
  type BringableProject,
  type EventPresence,
  type PresenceMark,
  eventPresenceSchema,
  presenceOwnerSchema,
} from "./model";

import styles from "@/components/public/PublicDetail.module.css";
import { EmailDoorField } from "@/emailDoor/EmailDoorField";
import { cn } from "@/lib/utils";

const mineSchema = presenceOwnerSchema.pick({ upcoming: true, projects: true });

interface Props {
  eventId: string;
  date: string;
  dateLabel: string;
  /** Beside a native event's lineup: coming without presenting is the second action. */
  secondary?: boolean;
}

const idToken = currentIdToken;

function initials(name: string): string {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
}

export function GoingPanel({
  eventId,
  date,
  dateLabel,
  secondary = false,
}: Props) {
  const authGeneration = useRef(0);
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [presence, setPresence] = useState<EventPresence | null>(null);
  const [mine, setMine] = useState<PresenceMark | null>(null);
  const [projects, setProjects] = useState<BringableProject[]>([]);
  const [open, setOpen] = useState(false);
  const [projectRepo, setProjectRepo] = useState<string>("");
  const [visible, setVisible] = useState(true);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  const loadPublic = useCallback(async () => {
    const response = await fetch(
      `/api/presence/events/${encodeURIComponent(eventId)}?date=${date}`,
      { cache: "no-store" },
    );
    if (response.ok) {
      const parsed = eventPresenceSchema.safeParse(await response.json());
      if (parsed.success) {
        setPresence(parsed.data);
      }
    }
  }, [eventId, date]);

  const loadMine = useCallback(async () => {
    const generation = authGeneration.current;
    const token = await idToken();
    if (!token) {
      return;
    }
    const response = await fetch("/api/presence", {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!response.ok) {
      return;
    }
    const parsed = mineSchema.safeParse(await response.json());
    if (!parsed.success) {
      return;
    }
    if (generation !== authGeneration.current) {
      return;
    }
    const data = parsed.data;
    const found =
      data.upcoming.find(
        (mark) => mark.eventId === eventId && mark.date === date,
      ) ?? null;
    setMine(found);
    setProjects(data.projects);
    setProjectRepo(found?.projectRepo ?? "");
    setVisible(found?.visible ?? true);
  }, [eventId, date]);

  useEffect(() => {
    void loadPublic().catch(() => undefined);
    return watchSignedIn((user) => {
      authGeneration.current += 1;
      setMine(null);
      setProjects([]);
      setProjectRepo("");
      setVisible(true);
      setOpen(false);
      setNote(null);
      setSignedIn(Boolean(user));
      if (user) {
        void loadMine()
          .catch(() => undefined)
          .then(() => {
            const query = new URLSearchParams(window.location.search);
            if (query.has("going")) {
              const bring = query.get("bring");
              if (bring) {
                setProjectRepo((current) => current || bring);
              }
              setOpen(true);
            }
          });
      }
    });
  }, [loadPublic, loadMine]);

  const save = async () => {
    const token = await idToken();
    if (!token) {
      return;
    }
    setBusy(true);
    try {
      const response = await fetch("/api/presence", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          eventId,
          date,
          projectRepo: projectRepo || null,
          visible,
        }),
      });
      if (!response.ok) {
        // SAFETY: presence errors are {error: string}.
        const body = (await response.json().catch(() => ({}))) as {
          error?: string;
        };
        setNote(body.error ?? "That didn't save. Try again.");
        return;
      }
      setOpen(false);
      setNote("It's on your calendar in Buffalo Projects.");
      await Promise.all([loadMine(), loadPublic()]).catch(() => undefined);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    const token = await idToken();
    if (!token) {
      return;
    }
    setBusy(true);
    try {
      const response = await fetch(
        `/api/presence?eventId=${encodeURIComponent(eventId)}&date=${date}`,
        { method: "DELETE", headers: { Authorization: `Bearer ${token}` } },
      );
      if (!response.ok) {
        throw new Error("That didn't save. Try again.");
      }
      setOpen(false);
      setNote(null);
      await Promise.all([loadMine(), loadPublic()]).catch(() => undefined);
    } finally {
      setBusy(false);
    }
  };

  const going = presence?.going ?? 0;
  const people = presence?.people ?? [];
  /** Back to this page with the panel open, once the emailed link is used. */
  const goingPath = `${typeof window === "undefined" ? "/" : window.location.pathname}?going=1`;

  // An empty count reads as an empty room, so the count shows once someone
  // has said they're going.
  return (
    <section
      aria-label={`Who’s going on ${dateLabel}`}
      className="flex flex-col gap-3"
    >
      {going > 0 ? (
        <div>
          <h2 className={styles["asideTitle"]}>Who’s going</h2>
          <p className={styles["trust"]}>
            <span className="tabular-nums">{going}</span> going · {dateLabel}
          </p>
        </div>
      ) : null}

      {people.length > 0 ? (
        <ul className="flex flex-col gap-1.5" aria-label="Going">
          {people.slice(0, 8).map((person, index) => (
            <li
              key={`${person.name}-${index}`}
              className="flex min-w-0 items-center gap-2 text-meta"
            >
              {person.avatarUrl ? (
                <img
                  src={person.avatarUrl}
                  alt=""
                  width={20}
                  height={20}
                  className="size-5 shrink-0 rounded-full object-cover"
                />
              ) : (
                <span
                  aria-hidden="true"
                  className="flex size-5 shrink-0 items-center justify-center rounded-full bg-well text-micro font-medium text-ink-2"
                >
                  {initials(person.name)}
                </span>
              )}
              <span className="truncate font-medium">{person.name}</span>
              {person.project ? (
                <span className="truncate text-ink-2">
                  ·{" "}
                  {person.project.url ? (
                    <a
                      href={person.project.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-ink"
                    >
                      {person.project.title}
                    </a>
                  ) : (
                    person.project.title
                  )}
                </span>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}

      {signedIn === false ? (
        <EmailDoorField
          actionLabel="I’m going"
          quiet={secondary}
          returnTo={goingPath}
          sentNote="Open the link and you’ll land back here to say what you’re bringing."
        />
      ) : null}

      {signedIn && !open ? (
        mine ? (
          <div className="flex items-center justify-between gap-2 text-body">
            <span className="font-medium">
              You’re going
              {mine.projectTitle ? (
                <span className="font-normal text-ink-2">
                  {" "}
                  with {mine.projectTitle}
                </span>
              ) : null}
            </span>
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="text-meta text-ink-2 hover:text-ink focus-blue"
            >
              Change
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className={secondary ? styles["secondary"] : styles["primary"]}
          >
            I’m going
          </button>
        )
      ) : null}

      {signedIn && open ? (
        <div className="flex flex-col gap-2.5 text-body">
          <label className="flex flex-col gap-1">
            <span className="text-meta text-ink-2">Bring a project</span>
            <select
              value={projectRepo}
              onChange={(event) => setProjectRepo(event.target.value)}
              className="h-9 rounded-control border border-line bg-canvas px-2 text-body"
            >
              <option value="">Just me</option>
              {projects.map((project) => (
                <option key={project.repo} value={project.repo}>
                  {project.title}
                </option>
              ))}
            </select>
            {projects.length === 0 ? (
              <a
                href="/app/sources"
                className="text-meta text-ink-2 hover:text-ink"
              >
                Bring your projects in from GitHub
              </a>
            ) : null}
          </label>
          <label className="flex items-center gap-2 text-meta">
            <input
              type="checkbox"
              checked={visible}
              onChange={(event) => setVisible(event.target.checked)}
            />
            Show my name{projectRepo ? " and project" : ""} here
          </label>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                void save().catch(() => setNote("That didn’t save. Try again."))
              }
              className={cn(styles["primary"], "flex-1 disabled:opacity-60")}
            >
              {mine ? "Save" : "I'm going"}
            </button>
            {mine ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => void remove().catch(() => setBusy(false))}
                className="h-9 rounded-control px-3 text-meta text-ink-2 hover:text-ink focus-blue"
              >
                Not going
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="h-9 rounded-control px-3 text-meta text-ink-2 hover:text-ink focus-blue"
              >
                Cancel
              </button>
            )}
          </div>
        </div>
      ) : null}

      {note ? (
        <p role="status" className="text-meta text-ink-2">
          {note}{" "}
          {note.startsWith("It's on") ? (
            <a href="/app" className="underline">
              See your nights
            </a>
          ) : null}
        </p>
      ) : null}
    </section>
  );
}
