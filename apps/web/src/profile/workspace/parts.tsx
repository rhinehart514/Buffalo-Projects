"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";

import type { PendingQuestion } from "./contracts";
import styles from "./Instrument.module.css";
import type { PanelLine, PersonRef } from "./tableModel";
import type { Answer, ProfileActions } from "./useProfile";

import { geist, geistMono } from "@/fonts/geist";
import { builderProfileStartPath } from "@/lib/builderProfileGuard";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/app", label: "Projects" },
  { href: "/app/people", label: "People" },
  { href: "/app/calls", label: "Calls" },
] as const;

const CLOCK = new Intl.DateTimeFormat("en-US", {
  weekday: "short",
  month: "short",
  day: "numeric",
  timeZone: "America/New_York",
});

/** The field every profile screen sits on, with the one bar across its top. */
export function Screen({
  name,
  children,
}: {
  /** The signed-in person's name, for their mark in the bar. */
  name?: string;
  children: ReactNode;
}) {
  const pathname = usePathname();
  return (
    <div className={cn(styles["screen"], geist.variable, geistMono.variable)}>
      <header className={styles["bar"]}>
        <div className={styles["barLeft"]}>
          <Link href="/" className={styles["wordmark"]}>
            Buffalo Projects
          </Link>
          <nav className={styles["nav"]} aria-label="Your profile">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                aria-current={pathname === item.href ? "page" : undefined}
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>
        <div className={styles["barRight"]}>
          <span className={styles["mono"]} suppressHydrationWarning>
            {CLOCK.format(new Date()).toLowerCase()}
          </span>
          <Link
            href="/app/settings"
            className={styles["you"]}
            aria-label="Settings"
          >
            {(name ?? "You").trim()[0]?.toUpperCase() ?? "Y"}
          </Link>
        </div>
      </header>
      <main>{children}</main>
    </div>
  );
}

/** What a screen says when it has no table to show yet. */
export function Standby({
  status,
  onRetry,
}: {
  status: "loading" | "error" | "no-profile";
  onRetry: () => void;
}) {
  return (
    <div
      className={styles["states"]}
      role={status === "error" ? "alert" : "status"}
      aria-busy={status === "loading"}
    >
      {status === "loading" ? (
        <>
          <p className={styles["statement"]}>Reading your record</p>
          <p className={styles["mono"]}>projects · people · calls</p>
        </>
      ) : status === "error" ? (
        <>
          <p className={styles["statement"]}>It didn’t load.</p>
          <p className={styles["muted"]}>
            Nothing was lost. Check your connection.
          </p>
          <div className={styles["actions"]}>
            <button
              type="button"
              className={styles["primary"]}
              onClick={onRetry}
            >
              Try again
            </button>
          </div>
        </>
      ) : (
        <>
          <p className={styles["statement"]}>
            You manage a page, but have no profile of your own.
          </p>
          <p className={styles["muted"]}>
            Add one and your projects start here.
          </p>
          <div className={styles["actions"]}>
            <Link
              href={builderProfileStartPath("/app")}
              className={styles["primary"]}
            >
              Add your profile
            </Link>
          </div>
        </>
      )}
    </div>
  );
}

/** Twelve weeks as bars: height and tone are the count, the last one is now. */
export function Bars({
  weeks,
  label,
}: {
  weeks: readonly number[];
  label: string;
}) {
  const most = Math.max(1, ...weeks);
  return (
    <span className={styles["bars"]} role="img" aria-label={label}>
      {weeks.map((count, index) => {
        const share = count / most;
        const level =
          count === 0
            ? 0
            : share > 0.75
              ? 4
              : share > 0.5
                ? 3
                : share > 0.25
                  ? 2
                  : 1;
        return (
          <span
            key={index}
            data-level={level}
            data-now={index === weeks.length - 1}
            style={
              count === 0
                ? undefined
                : { height: Math.max(5, Math.round(share * 24)) }
            }
          />
        );
      })}
    </span>
  );
}

export function Face({
  person,
  large,
}: {
  person: PersonRef;
  large?: boolean;
}) {
  return (
    <span
      className={cn(styles["face"], large && styles["faceLarge"])}
      title={person.name}
      aria-hidden={large ? true : undefined}
    >
      {person.initials}
    </span>
  );
}

export function Key({ children }: { children: string }) {
  return (
    <kbd className={styles["key"]} aria-hidden>
      {children}
    </kbd>
  );
}

/** One question, answered in place: write back, say yes, or leave it. */
export function Reply({
  question,
  onAnswer,
}: {
  question: PendingQuestion;
  onAnswer: ProfileActions["answer"];
}) {
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const writing = question.onYes?.kind === "reply";

  async function answer(choice: Answer) {
    setBusy(true);
    setFailed(false);
    try {
      await onAnswer(question, choice, reply.trim());
      setReply("");
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles["block"]}>
      {writing ? (
        <label className={styles["well"]}>
          <span className={styles["mono"]}>
            your answer · they see only this
          </span>
          <textarea
            rows={2}
            maxLength={2000}
            value={reply}
            onChange={(event) => setReply(event.target.value)}
          />
        </label>
      ) : null}
      <div className={styles["actions"]}>
        <button
          type="button"
          className={styles["primary"]}
          disabled={busy || (writing && !reply.trim())}
          onClick={() => void answer("yes")}
        >
          {question.yes}
          <Key>↵</Key>
        </button>
        {writing ? (
          <button
            type="button"
            className={styles["quiet"]}
            disabled={busy}
            onClick={() => void answer("decline")}
          >
            Decline
          </button>
        ) : null}
        <span className={styles["mono"]} role={failed ? "alert" : undefined}>
          {failed ? "that didn’t go through" : question.context.toLowerCase()}
        </span>
      </div>
    </div>
  );
}

function LineMove({
  line,
  actions,
}: {
  line: PanelLine;
  actions: ProfileActions;
}) {
  const [link, setLink] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const question = line.question;
  if (line.action) {
    return line.action.href.startsWith("/") ? (
      <Link href={line.action.href} className={styles["textMove"]}>
        {line.action.label}
      </Link>
    ) : (
      <a
        href={line.action.href}
        target="_blank"
        rel="noreferrer"
        className={styles["textMove"]}
      >
        {line.action.label}
      </a>
    );
  }
  if (question && question.onYes?.kind !== "reply") {
    return (
      <button
        type="button"
        className={styles["quiet"]}
        disabled={busy}
        onClick={() => {
          setBusy(true);
          void actions.answer(question, "yes").finally(() => setBusy(false));
        }}
      >
        {question.yes}
      </button>
    );
  }
  if (!line.linkFor) {
    return null;
  }
  const exchangeId = line.linkFor;
  return link ? (
    <span className={styles["well"]}>
      <input
        readOnly
        value={link}
        aria-label="Link to send"
        className={styles["linkField"]}
        onFocus={(event) => event.currentTarget.select()}
      />
    </span>
  ) : (
    <button
      type="button"
      className={styles["quiet"]}
      onClick={() => {
        void actions.link(exchangeId).then(setLink, () => setLink(null));
      }}
    >
      Copy link
      <Key>c</Key>
    </button>
  );
}

/** Lines under a row or a person: what it is, who and when, and one move. */
export function Lines({
  lines,
  actions,
  label,
}: {
  lines: readonly PanelLine[];
  actions: ProfileActions;
  label: string;
}) {
  return (
    <ul className={styles["lines"]} aria-label={label}>
      {lines.map((line) => (
        <li key={line.id} className={styles["line"]}>
          <span className={styles["lineText"]}>
            <span className={styles["lead"]}>{line.lead}</span>
            <span className={styles["mono"]}>
              {[line.detail, line.note]
                .filter(Boolean)
                .join(" · ")
                .toLowerCase()}
            </span>
          </span>
          <LineMove line={line} actions={actions} />
        </li>
      ))}
    </ul>
  );
}
