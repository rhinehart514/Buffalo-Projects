"use client";

// The one interaction for getting in, used wherever a signed-out person acts:
// a role or event page, the alerts bell, cohort and vision forms, the You
// menu, /signin and /beta. One button that opens in place into the field and
// its Send button, then one line saying where the link went.

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";

import { recallDoorEmail, rememberDoorEmail, requestDoor } from "./client";
import type { DoorIntent } from "./contracts";
import styles from "./EmailDoorField.module.css";

import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { cn } from "@/lib/utils";

export interface EmailDoorFieldProps {
  /** What finishing the link does, beyond signing in. */
  intent?: DoorIntent;
  /** Where the person lands after opening the link. Defaults to this page. */
  returnTo?: string;
  /** The action in the person's words, e.g. "Ask if it's still open". */
  actionLabel?: string;
  /** One line under the sent state naming what happens next. */
  sentNote?: string;
  /** Start closed as a single action that opens into the field (default) or open. */
  startOpen?: boolean;
  /** Fired once the link is sent, with the address. */
  onSent?: (email: string) => void;
  className?: string;
  /** Words on the button beside the open field. Default "Send link". */
  submitLabel?: string;
  /** Start with this address instead of the remembered one. */
  defaultEmail?: string;
  /** A second way in beside the page's one blue action: a secondary button. */
  quiet?: boolean;
  /** As wide as the column it stands in, like the moves above it. */
  fill?: boolean;
  /** Show "Email address" above the field, where the field is the page's task.
   * Elsewhere the label is read by screen readers only. */
  showLabel?: boolean;
  /** "lg" is the page's whole task: a 52px shell holding the field and its
   * button, for a page that asks for nothing but an email. */
  size?: "md" | "lg";
}

type Phase = "rest" | "open" | "working" | "sent";

const COOLDOWN_SECONDS = 30;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/u;
const GOOGLE_DOMAINS = new Set(["gmail.com", "googlemail.com"]);
const MICROSOFT_DOMAINS = new Set([
  "outlook.com",
  "hotmail.com",
  "live.com",
  "msn.com",
]);

/** Which inboxes to offer for an address: the match, or both when unknown. */
export function inboxesFor(email: string): Array<"gmail" | "outlook"> {
  const domain = email.split("@")[1]?.toLowerCase() ?? "";
  if (GOOGLE_DOMAINS.has(domain)) {
    return ["gmail"];
  }
  if (MICROSOFT_DOMAINS.has(domain)) {
    return ["outlook"];
  }
  return ["gmail", "outlook"];
}

function clock(seconds: number): string {
  return `0:${String(seconds).padStart(2, "0")}`;
}

export function EmailDoorField({
  intent,
  returnTo,
  actionLabel = "Continue with email",
  sentNote,
  startOpen = false,
  onSent,
  className,
  submitLabel = "Send link",
  defaultEmail,
  quiet = false,
  fill = false,
  showLabel = false,
  size = "md",
}: EmailDoorFieldProps) {
  const large = size === "lg";
  const inputId = useId();
  const errorId = useId();
  const [phase, setPhase] = useState<Phase>(startOpen ? "open" : "rest");
  const [email, setEmail] = useState(defaultEmail ?? "");
  const [sentTo, setSentTo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const restRef = useRef<HTMLButtonElement>(null);
  const sentRef = useRef<HTMLDivElement>(null);

  // The last address typed, unless this door was given one.
  useEffect(() => {
    if (defaultEmail === undefined) {
      const remembered = recallDoorEmail();
      if (remembered) {
        setEmail((current) => current || remembered);
      }
    }
  }, [defaultEmail]);

  useEffect(() => {
    if (phase === "open" && !startOpen) {
      inputRef.current?.focus();
    }
  }, [phase, startOpen]);

  useEffect(() => {
    if (phase === "sent") {
      sentRef.current?.focus();
    }
  }, [phase]);

  useEffect(() => {
    if (cooldown <= 0) {
      return undefined;
    }
    const timer = window.setTimeout(
      () => setCooldown((value) => value - 1),
      1000,
    );
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  const send = useCallback(
    async (address: string): Promise<boolean> => {
      setError(null);
      const trimmed = address.trim().toLowerCase();
      if (!EMAIL_PATTERN.test(trimmed)) {
        setError("That doesn't look like an email.");
        inputRef.current?.focus();
        return false;
      }
      setPhase("working");
      const target =
        returnTo ?? `${window.location.pathname}${window.location.search}`;
      const result = await requestDoor({
        email: trimmed,
        intent,
        returnTo: target,
      });
      if (result.status !== "sent") {
        setError(result.message);
        setPhase("open");
        return false;
      }
      rememberDoorEmail(result.email);
      setSentTo(result.email);
      setCooldown(COOLDOWN_SECONDS);
      setPhase("sent");
      onSent?.(result.email);
      return true;
    },
    [intent, onSent, returnTo],
  );

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (phase === "open") {
      void send(email);
    }
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Escape" && phase === "open" && !startOpen) {
      setError(null);
      setPhase("rest");
      restRef.current?.focus();
    }
  };

  const useAnother = () => {
    setError(null);
    setEmail("");
    setPhase("open");
    window.setTimeout(() => inputRef.current?.focus(), 0);
  };

  if (phase === "sent") {
    const inboxes = inboxesFor(sentTo);
    return (
      <div data-instrument className={cn(styles["door"], className ?? "")}>
        <div className={styles["sent"]} ref={sentRef} tabIndex={-1}>
          <p className={styles["sentLine"]} role="status" aria-live="polite">
            Link sent to <strong>{sentTo}</strong>.
          </p>
          <p className={styles["next"]}>
            {sentNote ??
              "Open it to finish, on any device. It works for an hour."}
          </p>
        </div>
        <div className={styles["actions"]}>
          {inboxes.includes("gmail") ? (
            <a
              className={styles["text"]}
              href={`https://mail.google.com/mail/?authuser=${encodeURIComponent(sentTo)}`}
              target="_blank"
              rel="noreferrer"
            >
              Open Gmail
            </a>
          ) : null}
          {inboxes.includes("outlook") ? (
            <a
              className={styles["text"]}
              href="https://outlook.live.com/mail/"
              target="_blank"
              rel="noreferrer"
            >
              Open Outlook
            </a>
          ) : null}
          <Button
            variant="surface"
            type="button"
            className={styles["text"]}
            disabled={cooldown > 0}
            onClick={() => void send(sentTo)}
          >
            Resend
            {cooldown > 0 ? (
              <span className={styles["clock"]}>{clock(cooldown)}</span>
            ) : null}
          </Button>
          <Button
            variant="surface"
            type="button"
            className={cn(styles["text"], styles["muted"])}
            onClick={useAnother}
          >
            Use another email
          </Button>
        </div>
        {error ? (
          <p className={styles["error"]} role="alert">
            {error}
          </p>
        ) : null}
      </div>
    );
  }

  const open = phase === "open" || phase === "working";
  const working = phase === "working";
  return (
    <form
      data-instrument
      data-size={size}
      data-fill={fill ? "" : undefined}
      className={cn(styles["door"], className ?? "")}
      onSubmit={onSubmit}
      noValidate
    >
      <label
        htmlFor={inputId}
        className={showLabel ? styles["label"] : "sr-only"}
      >
        Email address
      </label>
      <div className={styles["stage"]} data-open={open}>
        <Button
          variant={quiet ? "secondary" : "primary"}
          ref={restRef}
          type="button"
          className={styles["rest"]}
          tabIndex={open ? -1 : 0}
          aria-hidden={open}
          onClick={() => setPhase("open")}
        >
          {actionLabel}
        </Button>
        <div className={styles["field"]} aria-hidden={!open}>
          <Input
            ref={inputRef}
            id={inputId}
            edge="strong"
            variant={large ? "surface" : "default"}
            className={large ? styles["shellInput"] : styles["input"]}
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="you@example.com"
            value={email}
            tabIndex={open ? 0 : -1}
            readOnly={working}
            onKeyDown={onKeyDown}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? errorId : undefined}
            onChange={(event) => {
              setEmail(event.target.value);
              if (error) {
                setError(null);
              }
            }}
          />
          <Button
            type="submit"
            size={large ? "lg" : "md"}
            status={working ? "pending" : undefined}
            tabIndex={open ? 0 : -1}
          >
            {submitLabel}
          </Button>
        </div>
      </div>
      <p id={errorId} className={styles["error"]} role="alert" hidden={!error}>
        {error}
      </p>
    </form>
  );
}

/** The bare field and its button, for a place that must ask for an address. */
export function DoorAddressForm({
  onSubmit,
  submitLabel = "Continue",
  error,
}: {
  onSubmit: (email: string) => void;
  submitLabel?: string;
  error?: string | null;
}) {
  const [value, setValue] = useState("");
  const inputId = useId();
  return (
    <form
      data-instrument
      className={styles["door"]}
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (value.trim()) {
          onSubmit(value.trim().toLowerCase());
        }
      }}
    >
      <label htmlFor={inputId} className="sr-only">
        Email address
      </label>
      <div className={styles["field"]}>
        <Input
          id={inputId}
          edge="strong"
          className={styles["input"]}
          type="email"
          inputMode="email"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          autoFocus
          placeholder="you@example.com"
          value={value}
          aria-invalid={error ? true : undefined}
          onChange={(event) => setValue(event.target.value)}
        />
        <Button type="submit">{submitLabel}</Button>
      </div>
      {error ? (
        <p className={styles["error"]} role="alert">
          {error}
        </p>
      ) : null}
    </form>
  );
}

/** A full-width move. */
export function DoorMove({
  children,
  onClick,
}: {
  children: string;
  onClick: () => void;
}) {
  return (
    <div data-instrument className={styles["door"]}>
      <Button type="button" className={styles["wide"]} onClick={onClick}>
        {children}
      </Button>
    </div>
  );
}

/** A quiet text action beside the door: another way in. Link or button. */
export function DoorTextAction({
  children,
  href,
  onClick,
  expanded,
}: {
  children: string;
  href?: string;
  onClick?: () => void;
  expanded?: boolean;
}) {
  return href ? (
    <a className={styles["text"]} href={href}>
      {children}
    </a>
  ) : (
    <Button
      variant="surface"
      type="button"
      className={styles["text"]}
      aria-expanded={expanded}
      onClick={onClick}
    >
      {children}
    </Button>
  );
}
