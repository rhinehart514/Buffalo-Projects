"use client";

import { useCallback, useMemo, useState } from "react";

import styles from "./Saved.module.css";
import { dayWord } from "./words";

import { Link } from "@/components/common/Link";
import { SectionHead } from "@/components/patterns/PageHead";
import { say } from "@/components/patterns/Say/say";
import { Button } from "@/components/ui/Button";
import { Freshness, type FreshnessState } from "@/components/ui/Freshness";
import { Check } from "@/icons";
import { UNCHECKED } from "@/listings/missing";
import type { WeekApi } from "@/profile/week/weekApi";
import type { WeekApplication } from "@/week/contracts";

const failed = () =>
  say({
    look: "toast",
    tone: "failed",
    text: "That didn’t save. Try again.",
    irreversible: true,
  });

/**
 * The jobs whose apply link this person opened: asked once whether they
 * applied, then kept with what each listing says now and their own marks.
 */
export function Applications({
  api,
  listed,
  now,
}: {
  api: WeekApi;
  listed: readonly WeekApplication[];
  now: number;
}) {
  const [answers, setAnswers] = useState<
    Readonly<Record<string, WeekApplication["answer"]>>
  >({});
  const [marks, setMarks] = useState<
    Readonly<Record<string, WeekApplication["mark"]>>
  >({});

  const answer = useCallback(
    (application: WeekApplication, value: WeekApplication["answer"]) => {
      const before = answers[application.jobId] ?? application.answer;
      setAnswers((current) => ({ ...current, [application.jobId]: value }));
      const back = () =>
        setAnswers((current) => ({ ...current, [application.jobId]: before }));
      void api
        .change({ action: "answer", jobId: application.jobId, answer: value })
        .then(() =>
          say({
            look: "toast",
            tone: "done",
            text:
              value === "applied"
                ? `${application.title} is on your Applied list.`
                : `${application.title} is off your list.`,
            undo: () => {
              back();
              void api
                .change({
                  action: "answer",
                  jobId: application.jobId,
                  answer: before,
                })
                .catch(failed);
            },
          }),
        )
        .catch(() => {
          back();
          failed();
        });
    },
    [api, answers],
  );

  const mark = useCallback(
    (application: WeekApplication, value: WeekApplication["mark"]) => {
      const before = application.mark;
      const set = (next: WeekApplication["mark"]) =>
        setMarks((current) => ({ ...current, [application.jobId]: next }));
      set(value);
      void api
        .change({ action: "mark", jobId: application.jobId, mark: value })
        .then(() => {
          if (value !== "closed") {
            return;
          }
          say({
            look: "toast",
            tone: "done",
            text: `${application.title} is off your Applied list.`,
            undo: () => {
              set(before);
              void api
                .change({
                  action: "mark",
                  jobId: application.jobId,
                  mark: before,
                })
                .catch(failed);
            },
          });
        })
        .catch(() => {
          set(before);
          failed();
        });
    },
    [api],
  );

  const applications = useMemo(
    () =>
      listed.map((application) => ({
        ...application,
        answer: answers[application.jobId] ?? application.answer,
        mark:
          application.jobId in marks
            ? (marks[application.jobId] ?? null)
            : application.mark,
      })),
    [listed, answers, marks],
  );
  const waiting = applications.filter((a) => a.answer === "opened");
  const applied = applications.filter(
    (a) => a.answer === "applied" && a.mark !== "closed",
  );

  return (
    <>
      {waiting.length ? (
        <section className={styles["section"]} aria-labelledby="saved-waiting">
          <SectionHead id="saved-waiting" title="Did you apply?" />
          <ul className={styles["rows"]}>
            {waiting.map((application) => (
              <li key={application.jobId} className={styles["ask"]}>
                <div className={styles["text"]}>
                  <Link href={application.href} className={styles["title"]}>
                    {application.title}
                  </Link>
                  <span className={styles["meta"]}>
                    {application.employer} · you opened its apply link{" "}
                    {dayWord(application.openedAt, now)}
                  </span>
                </div>
                <div className={styles["choices"]}>
                  <Button
                    size="sm"
                    onClick={() => answer(application, "applied")}
                  >
                    I applied
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => answer(application, "not-applied")}
                  >
                    Didn’t apply
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {applied.length ? (
        <section className={styles["section"]} aria-labelledby="saved-applied">
          <SectionHead
            id="saved-applied"
            title="Applied"
            aside="What the listing says today"
          />
          <ul className={styles["rows"]}>
            {applied.map((application) => (
              <AppliedRow
                key={application.jobId}
                application={application}
                now={now}
                onMark={mark}
              />
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );
}

const POSTING_MARK: Record<
  WeekApplication["posting"]["state"],
  FreshnessState
> = {
  open: "current",
  closed: "closed",
  reposted: "new",
  "pay-posted": "new",
  "pay-changed": "new",
  unchecked: "stale",
};

function postingWords(application: WeekApplication, now: number): string {
  const { state, at, pay } = application.posting;
  switch (state) {
    case "closed":
      return at ? `Posting came down ${dayWord(at, now)}` : "Posting closed";
    case "unchecked":
      return UNCHECKED;
    case "reposted":
      return at ? `Reposted ${dayWord(at, now)}` : "Reposted";
    case "pay-posted":
      return `Pay now posted: ${pay ?? ""}`;
    case "pay-changed":
      return `Pay now ${pay ?? ""}`;
    case "open":
      return "Still listed";
  }
}

/** Where the listing's state was read, and when: never our own judgment. */
function sourceWords(application: WeekApplication, now: number): string {
  const { source, checkedAt, seenAt, state } = application.posting;
  if (state === "unchecked") {
    const last = source ? `Last seen on ${source}` : "Last seen";
    return seenAt ? `${last} ${dayWord(seenAt, now)}` : source ? last : "";
  }
  const where =
    state === "closed"
      ? `${application.posting.at ? "Gone from" : "Was on"} ${source ?? "the employer’s listing"}`
      : source
        ? `On ${source}`
        : "On the employer’s listing";
  return checkedAt ? `${where} · checked ${dayWord(checkedAt, now)}` : where;
}

function AppliedRow({
  application,
  now,
  onMark,
}: {
  application: WeekApplication;
  now: number;
  onMark: (application: WeekApplication, mark: WeekApplication["mark"]) => void;
}) {
  const { state } = application.posting;
  const changed = state !== "open" && state !== "unchecked";
  const heard = application.mark === "heard-back";
  return (
    <li className={styles["line"]} data-applied="">
      <span className={styles["mark"]}>
        <Freshness
          state={POSTING_MARK[state]}
          size="sm"
          label={postingWords(application, now)}
        />
      </span>
      <div className={styles["text"]}>
        <Link href={application.href} className={styles["title"]}>
          {application.title}
        </Link>
        <span className={styles["meta"]}>
          {application.employer}
          {application.answeredAt
            ? ` · applied ${dayWord(application.answeredAt, now)}`
            : ""}
        </span>
      </div>
      <div className={styles["said"]}>
        <span
          className={styles["state"]}
          data-changed={changed ? "" : undefined}
        >
          {state === "open" ? <Check aria-hidden /> : null}
          {postingWords(application, now)}
        </span>
        <span className={styles["meta"]}>{sourceWords(application, now)}</span>
      </div>
      <div className={styles["choices"]}>
        <Button
          size="sm"
          variant={heard ? "secondary" : "outline"}
          aria-pressed={heard}
          onClick={() => onMark(application, heard ? null : "heard-back")}
        >
          {heard ? <Check aria-hidden /> : null}
          Heard back
        </Button>
        <Button
          size="sm"
          variant="ghost"
          aria-label={`Close ${application.title}`}
          onClick={() => onMark(application, "closed")}
        >
          Close
        </Button>
      </div>
    </li>
  );
}
