"use client";

// An attendance mark does not replace the organizer's own registration.

import { useCallback, useEffect, useState, useRef } from "react";

import {
  type BringableProject,
  type PresenceMark,
  eventPresenceSchema,
  presenceOwnerSchema,
} from "./model";

import styles from "@/components/public/PublicDetail.module.css";
import { EmailDoorField } from "@/emailDoor/EmailDoorField";
import { cn } from "@/lib/utils";
import { watchSignedIn } from "@/services/http/clientAuth";
import { getIdToken } from "@/services/http/getIdToken";

/** What the last press did; a saved night links to the person's own list. */
type Note = { kind: "saved" | "error"; text: string };

const mineSchema = presenceOwnerSchema.pick({ upcoming: true, projects: true });

interface Props {
  eventId: string;
  date: string;
  dateLabel: string;
  /** Second to the page's main action (a spot, or the organizer's registration). */
  secondary?: boolean;
}

export function GoingPanel({
  eventId,
  date,
  dateLabel,
  secondary = false,
}: Props) {
  const authGeneration = useRef(0);
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [going, setGoing] = useState(0);
  const [mine, setMine] = useState<PresenceMark | null>(null);
  const [projects, setProjects] = useState<BringableProject[]>([]);
  const [open, setOpen] = useState(false);
  const [projectRepo, setProjectRepo] = useState<string>("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<Note | null>(null);

  const loadPublic = useCallback(async () => {
    const response = await fetch(
      `/api/presence/events/${eventId}?date=${date}`,
      { cache: "no-store" },
    );
    if (response.ok) {
      const parsed = eventPresenceSchema.safeParse(await response.json());
      if (parsed.success) {
        setGoing(parsed.data.going);
      }
    }
  }, [eventId, date]);

  const loadMine = useCallback(async () => {
    const generation = authGeneration.current;
    const token = await getIdToken();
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
  }, [eventId, date]);

  useEffect(() => {
    void loadPublic().catch(() => undefined);
    return watchSignedIn((user) => {
      authGeneration.current += 1;
      setMine(null);
      setProjects([]);
      setProjectRepo("");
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
    const token = await getIdToken();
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
        }),
      });
      if (!response.ok) {
        // SAFETY: presence errors are {error: string}.
        const body = (await response.json().catch(() => ({}))) as {
          error?: string;
        };
        setNote({
          kind: "error",
          text: body.error ?? "That didn't save. Try again.",
        });
        return;
      }
      setOpen(false);
      setNote({
        kind: "saved",
        text: "It's on your calendar in Buffalo Projects.",
      });
      await Promise.all([loadMine(), loadPublic()]).catch(() => undefined);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    const token = await getIdToken();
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

      {signedIn === false ? (
        <EmailDoorField
          actionLabel="I’m going"
          quiet={secondary}
          fill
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
              <a href="/app" className="text-meta text-ink-2 hover:text-ink">
                Bring your projects in from GitHub
              </a>
            ) : null}
          </label>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                void save().catch(() =>
                  setNote({
                    kind: "error",
                    text: "That didn’t save. Try again.",
                  }),
                )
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
          {note.text}{" "}
          {note.kind === "saved" ? (
            <a href="/app" className="underline">
              See your nights
            </a>
          ) : null}
        </p>
      ) : null}
    </section>
  );
}
