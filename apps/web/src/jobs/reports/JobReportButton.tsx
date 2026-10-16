"use client";

import { useId, useState, type FormEvent } from "react";

import styles from "./JobReportButton.module.css";
import {
  JOB_REPORT_NOTE_MAX,
  JOB_REPORT_REASON_LABELS,
  JOB_REPORT_REASONS,
  type JobReportReason,
} from "./schema";

type Status = "idle" | "sending" | "sent" | "failed";

/** "Something wrong?" on a job page: one tap, no account, no cookie. */
export function JobReportButton({ jobId }: { jobId: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<JobReportReason | null>(null);
  const [note, setNote] = useState("");
  const [website, setWebsite] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const panelId = useId();
  const noteId = useId();
  const countId = useId();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!reason || status === "sending") {
      return;
    }
    setStatus("sending");
    try {
      const response = await fetch("/api/jobs/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "omit",
        body: JSON.stringify({
          jobId,
          reason,
          note: note.trim() || undefined,
          website,
        }),
      });
      setStatus(response.ok ? "sent" : "failed");
    } catch {
      setStatus("failed");
    }
  }

  if (status === "sent") {
    return (
      <p className={styles["done"]} role="status">
        Thanks. We&apos;ll check this listing.
      </p>
    );
  }

  return (
    <div className={styles["report"]}>
      <button
        type="button"
        className={styles["toggle"]}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
      >
        Something wrong?
      </button>
      {open ? (
        <form
          id={panelId}
          className={styles["panel"]}
          onSubmit={(event) => void submit(event)}
        >
          <fieldset className={styles["reasons"]}>
            <legend className={styles["legend"]}>
              What looks wrong with this listing?
            </legend>
            {JOB_REPORT_REASONS.map((value) => (
              <label key={value} className={styles["reason"]}>
                <input
                  type="radio"
                  name="reason"
                  value={value}
                  checked={reason === value}
                  onChange={() => setReason(value)}
                />
                {JOB_REPORT_REASON_LABELS[value]}
              </label>
            ))}
          </fieldset>
          <label htmlFor={noteId} className={styles["noteLabel"]}>
            Anything else? (optional)
          </label>
          <textarea
            id={noteId}
            className={styles["note"]}
            value={note}
            maxLength={JOB_REPORT_NOTE_MAX}
            rows={3}
            aria-describedby={countId}
            onChange={(event) => setNote(event.target.value)}
          />
          <p id={countId} className={styles["count"]}>
            {note.length}/{JOB_REPORT_NOTE_MAX}
          </p>
          <div className={styles["trap"]} aria-hidden="true">
            <label>
              Website
              <input
                type="text"
                name="website"
                tabIndex={-1}
                autoComplete="off"
                value={website}
                onChange={(event) => setWebsite(event.target.value)}
              />
            </label>
          </div>
          {status === "failed" ? (
            <p className={styles["error"]} role="alert">
              That didn&apos;t send. Try again in a minute.
            </p>
          ) : null}
          <button
            type="submit"
            className={styles["send"]}
            disabled={!reason || status === "sending"}
          >
            {status === "sending" ? "Sending…" : "Send report"}
          </button>
        </form>
      ) : null}
    </div>
  );
}
