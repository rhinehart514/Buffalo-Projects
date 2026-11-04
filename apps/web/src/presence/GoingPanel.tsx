"use client";

// The first thing on an event page: who is going to the next night, and one
// tap to join them, bringing a project if you like. The mark is yours; the
// organizer's own registration stays one link away.

import { useCallback, useEffect, useState } from "react";
import { z } from "zod";

import { currentIdToken, watchSignedIn } from "./clientAuth";
import {
  type BringableProject,
  type EventPresence,
  type PresenceMark,
  presenceMarkSchema,
} from "./model";

import styles from "@/components/public/PublicDetail.module.css";

const eventPresenceSchema: z.ZodType<EventPresence> = z.object({
  eventId: z.string(),
  date: z.string(),
  going: z.number(),
  people: z.array(
    z.object({
      name: z.string(),
      handle: z.string().nullable(),
      avatarUrl: z.string().nullable(),
      project: z
        .object({ title: z.string(), url: z.string().nullable() })
        .nullable(),
    }),
  ),
});

const mineSchema = z.object({
  upcoming: z.array(presenceMarkSchema),
  projects: z.array(
    z.object({
      repo: z.string(),
      title: z.string(),
      url: z.string().nullable(),
    }),
  ),
});

interface Props {
  eventId: string;
  date: string;
  dateLabel: string;
}

const idToken = currentIdToken;

function initials(name: string): string {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
}

export function GoingPanel({ eventId, date, dateLabel }: Props) {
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
    setBusy(false);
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
  };

  const remove = async () => {
    const token = await idToken();
    if (!token) {
      return;
    }
    setBusy(true);
    await fetch(
      `/api/presence?eventId=${encodeURIComponent(eventId)}&date=${date}`,
      { method: "DELETE", headers: { Authorization: `Bearer ${token}` } },
    );
    setBusy(false);
    setOpen(false);
    setNote(null);
    await Promise.all([loadMine(), loadPublic()]).catch(() => undefined);
  };

  const going = presence?.going ?? 0;
  const people = presence?.people ?? [];
  const signInHref = `/signin?redirect=${encodeURIComponent(
    `${typeof window === "undefined" ? "" : window.location.pathname}?going=1`,
  )}`;

  return (
    <section
      aria-labelledby="going-heading"
      className="flex flex-col gap-3 border-b border-border pb-5"
    >
      <div>
        <h2 id="going-heading" className={styles["asideTitle"]}>
          Who’s going
        </h2>
        <p className={styles["trust"]}>
          {dateLabel} · {going === 0 ? "no one yet" : `${going} going`}
        </p>
      </div>

      {people.length > 0 ? (
        <ul className="flex flex-col gap-1.5" aria-label="Going">
          {people.slice(0, 8).map((person, index) => (
            <li
              key={`${person.name}-${index}`}
              className="flex min-w-0 items-center gap-2 text-xs"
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
                  className="flex size-5 shrink-0 items-center justify-center rounded-full bg-muted text-[9px] font-medium text-foreground-secondary"
                >
                  {initials(person.name)}
                </span>
              )}
              <span className="truncate font-medium">{person.name}</span>
              {person.project ? (
                <span className="truncate text-foreground-secondary">
                  ·{" "}
                  {person.project.url ? (
                    <a
                      href={person.project.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-foreground"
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
        <a href={signInHref} className={styles["primary"]}>
          I’m going
        </a>
      ) : null}

      {signedIn && !open ? (
        mine ? (
          <div className="flex items-center justify-between gap-2 text-sm">
            <span className="font-medium">
              You’re going
              {mine.projectTitle ? (
                <span className="font-normal text-foreground-secondary">
                  {" "}
                  with {mine.projectTitle}
                </span>
              ) : null}
            </span>
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="text-xs text-foreground-secondary hover:text-foreground focus-blue"
            >
              Change
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className={styles["primary"]}
          >
            I’m going
          </button>
        )
      ) : null}

      {signedIn && open ? (
        <div className="flex flex-col gap-2.5 text-sm">
          <label className="flex flex-col gap-1">
            <span className="text-xs text-foreground-secondary">
              Bring a project
            </span>
            <select
              value={projectRepo}
              onChange={(event) => setProjectRepo(event.target.value)}
              className="h-9 rounded-md border border-border bg-background px-2 text-sm"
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
                href="/app/import"
                className="text-xs text-foreground-secondary hover:text-foreground"
              >
                Bring your projects in from GitHub
              </a>
            ) : null}
          </label>
          <label className="flex items-center gap-2 text-xs">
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
              className={`${styles["primary"]} flex-1 disabled:opacity-60`}
            >
              {mine ? "Save" : "I'm going"}
            </button>
            {mine ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => void remove().catch(() => setBusy(false))}
                className="h-9 rounded-md px-3 text-xs text-foreground-secondary hover:text-foreground focus-blue"
              >
                Not going
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="h-9 rounded-md px-3 text-xs text-foreground-secondary hover:text-foreground focus-blue"
              >
                Cancel
              </button>
            )}
          </div>
        </div>
      ) : null}

      {note ? (
        <p role="status" className="text-xs text-foreground-secondary">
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
