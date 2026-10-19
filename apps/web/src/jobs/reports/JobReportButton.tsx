"use client";

import { useId, useState, type FormEvent } from "react";

import styles from "./JobReportButton.module.css";
import {
  JOB_REPORT_NOTE_MAX,
  JOB_REPORT_REASON_LABELS,
  JOB_REPORT_REASONS,
  type JobReportReason,
} from "./schema";

import { Button } from "@/components/ui/Button";
import { RadioChoiceCard, RadioChoiceGroup } from "@/components/ui/ChoiceCard";
import { Textarea } from "@/components/ui/Textarea";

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
      <Button
        type="button"
        variant="link"
        size="sm"
        className={styles["toggle"]}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
      >
        Something wrong?
      </Button>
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
            <RadioChoiceGroup<JobReportReason | null>
              name="reason"
              value={reason}
              onValueChange={(value) => setReason(value)}
              className={styles["reasonList"]}
            >
              {JOB_REPORT_REASONS.map((value) => (
                <RadioChoiceCard<JobReportReason | null>
                  key={value}
                  value={value}
                  title={JOB_REPORT_REASON_LABELS[value]}
                />
              ))}
            </RadioChoiceGroup>
          </fieldset>
          <label htmlFor={noteId} className={styles["noteLabel"]}>
            Anything else? (optional)
          </label>
          <Textarea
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
                data-native-control="honeypot"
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
          <Button
            type="submit"
            variant="outline"
            className={styles["send"]}
            disabled={!reason || status === "sending"}
          >
            {status === "sending" ? "Sending…" : "Send report"}
          </Button>
        </form>
      ) : null}
    </div>
  );
}
