"use client";

import { useId, useState } from "react";
import type { FormEvent } from "react";
import { z } from "zod";

import styles from "./Shipped.module.css";

import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import {
  FEEDBACK_MAX,
  NAME_MAX,
  linkLabel,
  type Feedback,
  type Ship,
} from "@/shipped/shipLog";

export const feedbackSchema = z.object({
  id: z.string(),
  shipId: z.string(),
  text: z.string(),
  name: z.string().nullable(),
  createdAt: z.string(),
});
const postSchema = z.object({
  feedback: feedbackSchema.nullable().optional(),
  error: z.string().optional(),
});

/**
 * One ship, its ask, and its feedback thread. Replying is one line and an
 * optional name; the reply shows under the ship straight away.
 */
export function ShipRow({
  ship,
  fresh,
  onFeedback,
}: {
  ship: Ship;
  fresh: boolean;
  onFeedback: (feedback: Feedback) => void;
}) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [name, setName] = useState("");
  const [website, setWebsite] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ids = { text: useId(), name: useId() };
  const count = ship.feedback.length;

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending) {
      return;
    }
    setSending(true);
    setError(null);
    try {
      const response = await fetch("/api/shipped/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ shipId: ship.id, text, name, website }),
      });
      const parsed = postSchema.safeParse(await response.json());
      if (!response.ok || !parsed.success) {
        throw new Error(
          (parsed.success && parsed.data.error) ||
            "That didn't save. Try again.",
        );
      }
      if (parsed.data.feedback) {
        onFeedback(parsed.data.feedback);
      }
      setText("");
      setOpen(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "That didn't save.");
    } finally {
      setSending(false);
    }
  }

  return (
    <li className={styles["row"]} data-fresh={fresh ? true : undefined}>
      <div className={styles["rowHead"]}>
        <p className={styles["thing"]}>{ship.what}</p>
        <p className={styles["meta"]}>
          <span>{ship.name ?? "Anonymous"}</span>
          {ship.link ? (
            <a
              className={styles["link"]}
              href={ship.link}
              target="_blank"
              rel="nofollow ugc noopener noreferrer"
            >
              {linkLabel(ship.link)} <span aria-hidden="true">↗</span>
            </a>
          ) : null}
        </p>
      </div>

      {ship.ask ? (
        <p className={styles["ask"]}>
          <span>Wants feedback on</span> {ship.ask}
        </p>
      ) : null}

      {count > 0 ? (
        <ol className={styles["thread"]} aria-label="Feedback">
          {ship.feedback.map((reply) => (
            <li key={reply.id}>
              <p>{reply.text}</p>
              <small>{reply.name ?? "Anonymous"}</small>
            </li>
          ))}
        </ol>
      ) : null}

      {open ? (
        <form
          className={styles["reply"]}
          onSubmit={(event) => void send(event)}
        >
          <label className="sr-only" htmlFor={ids.text}>
            Your feedback on {ship.what}
          </label>
          <Input
            id={ids.text}
            className={styles["replyText"]}
            value={text}
            onChange={(event) => setText(event.target.value)}
            maxLength={FEEDBACK_MAX}
            minLength={2}
            required
            autoComplete="off"
            autoFocus
            placeholder={ship.ask ? "Your take on that…" : "What you noticed…"}
          />
          <label className="sr-only" htmlFor={ids.name}>
            Your name, if you want
          </label>
          <Input
            id={ids.name}
            className={styles["replyName"]}
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={NAME_MAX}
            autoComplete="name"
            placeholder="Name (optional)"
          />
          <label className={styles["trap"]} aria-hidden="true">
            Website
            <Input
              tabIndex={-1}
              value={website}
              onChange={(event) => setWebsite(event.target.value)}
              autoComplete="off"
            />
          </label>
          <Button type="submit" size="md" disabled={sending}>
            {sending ? "Sending…" : "Send"}
          </Button>
          <Button
            type="button"
            size="md"
            variant="ghost"
            onClick={() => setOpen(false)}
          >
            Cancel
          </Button>
          {error ? (
            <p className={styles["replyError"]} role="alert">
              {error}
            </p>
          ) : null}
        </form>
      ) : (
        <Button
          type="button"
          size="sm"
          variant="outline"
          className={styles["give"]}
          onClick={() => setOpen(true)}
        >
          {count === 0 ? "Give the first feedback" : "Add feedback"}
        </Button>
      )}
    </li>
  );
}
