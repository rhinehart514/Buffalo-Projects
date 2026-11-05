"use client";

// Home's record of showing up: the nights you said you're going to, the ones
// behind you, and the two ways to take them elsewhere: a calendar you
// subscribe to once, and the API your own agent can use.

import { useEffect, useState, useRef } from "react";

import { currentIdToken, watchSignedIn } from "./clientAuth";
import {
  nightLabel,
  type PresenceMark,
  presenceNightsSchema,
  presenceCalendarLinksSchema,
  type PresenceCalendarLinks,
} from "./model";

import { Calendar, Copy } from "@/icons";

const idToken = currentIdToken;

function shortDate(date: string): string {
  return nightLabel(date, true);
}

function Night({ mark }: { mark: PresenceMark }) {
  return (
    <li className="grid grid-cols-[88px_minmax(0,1fr)] items-baseline gap-3 py-1.5 text-sm">
      <span className="tabular-nums text-foreground-secondary">
        {shortDate(mark.date)}
      </span>
      <span className="min-w-0 truncate">
        <a href={mark.eventPath} className="font-medium hover:underline">
          {mark.eventName}
        </a>
        <span className="text-foreground-secondary">
          {" "}
          · {mark.host}
          {mark.projectTitle ? ` · bringing ${mark.projectTitle}` : ""}
        </span>
      </span>
    </li>
  );
}

export function YourNights() {
  const authGeneration = useRef(0);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [upcoming, setUpcoming] = useState<PresenceMark[] | null>(null);
  const [past, setPast] = useState<PresenceMark[]>([]);
  const [links, setLinks] = useState<PresenceCalendarLinks | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(
    () =>
      watchSignedIn((user) => {
        authGeneration.current += 1;
        setUpcoming(null);
        setPast([]);
        setLinks(null);
        setCopied(false);
        if (user) {
          void load().catch(() => undefined);
        }
      }),
    [],
  );

  useEffect(
    () => () => {
      if (copyTimer.current) {
        clearTimeout(copyTimer.current);
      }
    },
    [],
  );

  async function load() {
    const generation = authGeneration.current;
    {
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
      const parsed = presenceNightsSchema.safeParse(await response.json());
      if (!parsed.success) {
        return;
      }
      if (generation !== authGeneration.current) {
        return;
      }
      setUpcoming(parsed.data.upcoming);
      setPast(parsed.data.past);
    }
  }

  const subscribe = async () => {
    const generation = authGeneration.current;
    const token = await idToken();
    if (!token) {
      return;
    }
    const response = await fetch("/api/presence/calendar", {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (response.ok) {
      const parsed = presenceCalendarLinksSchema.safeParse(
        await response.json(),
      );
      if (parsed.success && generation === authGeneration.current) {
        setLinks(parsed.data);
      }
    }
  };

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      if (copyTimer.current) {
        clearTimeout(copyTimer.current);
      }
      copyTimer.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  if (upcoming === null) {
    return null;
  }

  return (
    <section
      aria-labelledby="your-nights-heading"
      className="flex flex-col gap-2"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2
          id="your-nights-heading"
          className="flex items-center gap-2 text-base font-semibold"
        >
          <Calendar size={16} aria-hidden="true" />
          Your nights
        </h2>
        {upcoming.length > 0 || past.length > 0 ? (
          links ? (
            <span className="flex flex-wrap items-center gap-3 text-xs">
              <a
                href={links.google}
                target="_blank"
                rel="noopener noreferrer"
                className="underline"
              >
                Add to Google Calendar
              </a>
              <a href={links.webcal} className="underline">
                Apple or Outlook
              </a>
              <button
                type="button"
                onClick={() => void copy(links.url)}
                className="inline-flex items-center gap-1 text-foreground-secondary hover:text-foreground"
              >
                <Copy size={12} aria-hidden="true" />
                {copied ? "Copied" : "Copy link"}
              </button>
            </span>
          ) : (
            <button
              type="button"
              onClick={() => void subscribe().catch(() => undefined)}
              className="text-xs text-foreground-secondary underline hover:text-foreground"
            >
              Subscribe in your calendar
            </button>
          )
        ) : null}
      </div>
      {upcoming.length === 0 ? (
        <p className="text-sm text-foreground-secondary">
          Nothing yet.{" "}
          <a href="/events/this-week" className="underline">
            See what’s on this week
          </a>{" "}
          and tap I’m going on anything; bring a project if you like.
        </p>
      ) : (
        <ul>
          {upcoming.map((mark) => (
            <Night key={`${mark.eventId}-${mark.date}`} mark={mark} />
          ))}
        </ul>
      )}
      {past.length > 0 ? (
        <details>
          <summary className="cursor-pointer text-xs text-foreground-secondary">
            Past nights {past.length}
          </summary>
          <ul>
            {past.map((mark) => (
              <Night key={`${mark.eventId}-${mark.date}`} mark={mark} />
            ))}
          </ul>
        </details>
      ) : null}
    </section>
  );
}
