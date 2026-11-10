"use client";

import Link from "next/link";
import { useState } from "react";

import type {
  HomeWallModel,
  PendingQuestion,
  SideNote,
  TableRow,
} from "./contracts";
import { OpenExchangeForm } from "./OpenExchangeForm";
import { WantsPicker } from "./WantsPicker";
import styles from "./Workspace.module.css";

import { Figures } from "@/components/composition/Figures";
import { Plate } from "@/components/composition/Plate";
import { Reach } from "@/components/composition/Reach";
import { StackChart } from "@/components/composition/RecordMarks";
import { Row, Rows } from "@/components/composition/Rows";
import { Tracks } from "@/components/composition/Tracks";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Textarea } from "@/components/ui/Textarea";
import type { OpenExchange } from "@/exchanges/contracts";
import { cn } from "@/lib/utils";
import type { PaperKind } from "@/papers/contracts";
import type { WantsInput } from "@/wants/contracts";

export type Answer = "yes" | "no" | "decline";

/** A way in: an in-app link, or a source that opens in its own tab. */
function Way({ action }: { action: NonNullable<TableRow["action"]> }) {
  return action.href.startsWith("/") ? (
    <Link href={action.href}>{action.label}</Link>
  ) : (
    <a href={action.href} target="_blank" rel="noreferrer">
      {action.label}
    </a>
  );
}

function NoteRow({ note }: { note: SideNote }) {
  return (
    <Row
      lead={note.statement}
      detail={note.detail ? `${note.label} · ${note.detail}` : note.label}
      figure={note.figure}
      action={note.action ? <Way action={note.action} /> : null}
    />
  );
}

/**
 * Home. Top left, on the one raised plate, the single thing that is yours to
 * do: say what you're after, or answer whoever is waiting. Top right, what is
 * open to you, with its figures on one edge. Below, what is in motion between
 * you and anyone else, and what your record can stand behind today. Every
 * table is the same row: what it is, who stands behind it, the figure, one way
 * in. The month of work is the ground.
 */
export function HomeWall({
  model,
  onAnswer,
  onWants,
  onOpen,
  onPapers,
  onAskLink,
}: {
  model: HomeWallModel;
  /** Resolves when the answer has been acted on; rejects to keep the question. */
  onAnswer?: (
    question: PendingQuestion,
    answer: Answer,
    /** What the person wrote, when the question is one to write back to. */
    note?: string,
  ) => Promise<void> | void;
  /** Make or fetch the link people can put questions to this person through. */
  onAskLink?: () => Promise<string>;
  onWants?: (input: WantsInput) => Promise<void>;
  onOpen?: (input: OpenExchange) => Promise<{ url: string | null }>;
  /** Replace the papers the person holds. */
  onPapers?: (held: readonly PaperKind[]) => Promise<void>;
}) {
  const [answered, setAnswered] = useState(0);
  const [changingWants, setChangingWants] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [reply, setReply] = useState("");
  const question = model.questions[answered];
  const writing = question?.onYes?.kind === "reply";
  const next = model.questions[answered + 1];
  // Never said: asked before anything else. Gone old: asked once you're clear.
  const askWants =
    Boolean(onWants) &&
    (changingWants ||
      (model.wants.ask && (model.wants.chosen.length === 0 || !question)));
  // With nothing waiting, the work worth resuming takes the big plate.
  const resume = question ? undefined : model.pickUp;
  // Exchanges are drawn on the calendar; the rows carry everything else.
  const moving = [
    ...(model.calendar.tracks.length > 0 ? [] : model.waiting),
    model.withAgent,
    resume ? undefined : model.pickUp,
    model.night,
  ].filter((note): note is SideNote => Boolean(note));
  // A door drawn on the ladder isn't listed again beneath it.
  const onLadder = new Set(model.reach.map((rung) => rung.id));
  const facts = model.staysTrue.groups.flatMap((group) =>
    group.lines.map((line) => ({ ...line, about: group.about })),
  );

  async function answer(choice: Answer) {
    if (!question || busy) {
      return;
    }
    setBusy(true);
    setFailed(false);
    try {
      await onAnswer?.(question, choice, reply.trim());
      setReply("");
      setAnswered((count) => count + 1);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  async function togglePaper(kind: PaperKind) {
    if (!onPapers || busy) {
      return;
    }
    const held = new Set(
      model.open.papers.filter((paper) => paper.held).map((p) => p.kind),
    );
    if (held.has(kind)) {
      held.delete(kind);
    } else {
      held.add(kind);
    }
    setBusy(true);
    try {
      await onPapers([...held]);
    } finally {
      setBusy(false);
    }
  }

  const held = model.open.papers.filter((paper) => paper.held).length;
  const sections = [
    {
      href: "#yours",
      name: "Yours to do",
      count: String(model.questions.length - answered),
    },
    {
      href: "#between",
      name: "Between you",
      count: String(model.calendar.tracks.length),
    },
    {
      href: "#open",
      name: "Open to you",
      count: String(model.open.rows.length),
    },
    {
      href: "#papers",
      name: "Papers",
      count:
        model.open.papers.length > 0
          ? `${held}/${model.open.papers.length}`
          : "",
    },
    {
      href: "#record",
      name: "Record",
      count: String(
        facts.length +
          (model.staysTrue.groups.length > 0 || facts.length > 0 ? 1 : 0),
      ),
    },
  ];

  return (
    <div className={styles["dash"]}>
      <Plate
        tone="paper"
        as="nav"
        aria-label="Your record"
        className={styles["rail"]}
      >
        <div className={styles["stack"]}>
          <p className={styles["railName"]}>{model.name}</p>
          {model.wants.line ? (
            <p className={cn(styles["meta"], styles["muted"])}>
              {model.wants.line}
            </p>
          ) : null}
          {onWants ? (
            <button
              type="button"
              className={cn(styles["noteLink"], styles["start"])}
              onClick={() => setChangingWants(true)}
            >
              {model.wants.line
                ? "Change what you’re after"
                : "Say what you’re after"}
            </button>
          ) : null}
        </div>
        <ul className={styles["railList"]}>
          {sections.map((section) => (
            <li key={section.href}>
              <a href={section.href} className={styles["railLink"]}>
                <span>{section.name}</span>
                <span className={styles["railCount"]}>{section.count}</span>
              </a>
            </li>
          ))}
        </ul>
      </Plate>
      <div className={styles["wall"]}>
        <Plate tone="paper" className={cn(styles["side"], styles["span"])}>
          <Figures label="Where you stand" figures={model.figures} />
        </Plate>
        <Plate
          tone={question || askWants ? "raised" : "paper"}
          id="yours"
          className={styles["question"]}
          aria-live="polite"
        >
          {askWants && onWants ? (
            <WantsPicker
              wants={model.wants}
              onSave={async (input) => {
                await onWants(input);
                setChangingWants(false);
              }}
              onCancel={
                changingWants ? () => setChangingWants(false) : undefined
              }
            />
          ) : (
            <>
              <p className={styles["label"]}>
                {question
                  ? `Waiting on you · ${answered + 1} of ${model.questions.length}`
                  : resume
                    ? `Nothing is waiting on you · ${resume.label}`
                    : "Nothing is waiting on you"}
              </p>
              <h1 className={styles["poster"]}>
                {question
                  ? question.question
                  : resume
                    ? resume.statement
                    : "You’re clear."}
              </h1>
              {question ? (
                <div className={styles["stack"]}>
                  {writing ? (
                    <>
                      <Textarea
                        aria-label="Your answer"
                        rows={3}
                        maxLength={2000}
                        value={reply}
                        onChange={(event) => setReply(event.target.value)}
                      />
                      {facts.length > 0 ? (
                        <ul
                          className={styles["papers"]}
                          aria-label="Add from your record"
                        >
                          {facts.slice(0, 4).map((line) => (
                            <li key={line.id}>
                              <button
                                type="button"
                                className={styles["paper"]}
                                title={line.behind}
                                onClick={() =>
                                  setReply(
                                    (current) =>
                                      `${current}${current && !current.endsWith(" ") ? " " : ""}${line.says} (${line.behind})`,
                                  )
                                }
                              >
                                + {line.says}
                              </button>
                            </li>
                          ))}
                        </ul>
                      ) : null}
                    </>
                  ) : null}
                  <div className={styles["actions"]}>
                    <Button
                      size="lg"
                      disabled={busy || (writing && !reply.trim())}
                      onClick={() => void answer("yes")}
                    >
                      {question.yes}
                    </Button>
                    <Button
                      size="lg"
                      variant="secondary"
                      disabled={busy}
                      onClick={() => void answer("no")}
                    >
                      {question.no}
                    </Button>
                    {writing ? (
                      <Button
                        size="lg"
                        variant="ghost"
                        disabled={busy}
                        onClick={() => void answer("decline")}
                      >
                        Decline
                      </Button>
                    ) : null}
                  </div>
                  <div
                    className={cn(
                      styles["spread"],
                      styles["meta"],
                      styles["muted"],
                    )}
                  >
                    <span role={failed ? "alert" : undefined}>
                      {failed
                        ? "That didn’t go through. Try again."
                        : question.context}
                    </span>
                    {next ? <span>Next: {next.question}</span> : null}
                  </div>
                </div>
              ) : resume?.action ? (
                <div>
                  <ButtonLink
                    size="lg"
                    render={<Link href={resume.action.href} />}
                  >
                    {resume.action.label}
                  </ButtonLink>
                </div>
              ) : (
                <p className={cn(styles["meta"], styles["muted"])}>
                  {model.connected
                    ? "Answers, signatures and the nightly check ask here when something needs you."
                    : "Answers and signatures ask here when something needs you."}
                </p>
              )}
            </>
          )}
        </Plate>

        <Plate tone="paper" className={styles["side"]}>
          <Rows
            label="In motion"
            lead={
              model.calendar.tracks.length > 0
                ? undefined
                : "Nothing is out with anyone else yet."
            }
          >
            {moving.map((note) => (
              <NoteRow key={`${note.label}:${note.statement}`} note={note} />
            ))}
          </Rows>

          {onOpen ? (
            <OpenExchangeForm onOpen={onOpen} onAskLink={onAskLink} />
          ) : null}
        </Plate>

        {model.calendar.tracks.length > 0 ? (
          <Plate
            tone="paper"
            id="between"
            className={cn(styles["side"], styles["span"])}
          >
            <p className={cn(styles["label"], styles["muted"])}>
              Between you and others · a dark square is your move, a blue one is
              theirs
            </p>
            <Tracks
              label="Six weeks, three back and three ahead"
              tracks={model.calendar.tracks}
              todayIndex={model.calendar.todayIndex}
              marks={model.calendar.marks}
            />
          </Plate>
        ) : null}
        <Plate
          tone="paper"
          id="open"
          className={cn(styles["side"], styles["span"])}
        >
          {model.reach.length > 0 ? (
            <section
              aria-label="How far you can sell"
              className={styles["stack"]}
            >
              <p className={cn(styles["label"], styles["muted"])}>
                Open to you
              </p>
              <p className={styles["statement"]}>{model.open.lead}</p>
              <p className={cn(styles["meta"], styles["muted"])}>
                How large a contract each can award you without a formal bid.
              </p>
              <Reach label="Contract size by buyer" rungs={model.reach} />
            </section>
          ) : null}
          <Rows
            label={model.reach.length > 0 ? "Also open" : "Open to you"}
            lead={model.reach.length > 0 ? undefined : model.open.lead}
          >
            {model.open.rows
              .filter((row) => !onLadder.has(row.id))
              .map((row) => (
                <Row
                  key={row.id}
                  lead={row.lead}
                  detail={row.detail}
                  note={row.note}
                  figure={row.figure}
                  action={row.action ? <Way action={row.action} /> : null}
                />
              ))}
          </Rows>
          {model.open.nothingFor ? (
            <p className={cn(styles["meta"], styles["muted"])}>
              {model.open.nothingFor}
            </p>
          ) : null}
          {model.open.papers.length > 0 ? (
            <section
              id="papers"
              aria-label="Your papers"
              className={styles["stack"]}
            >
              <p className={cn(styles["label"], styles["muted"])}>
                Your papers · tap the ones you hold
              </p>
              <ul className={styles["papers"]}>
                {model.open.papers.map((paper) => (
                  <li key={paper.kind}>
                    <button
                      type="button"
                      aria-pressed={paper.held}
                      title={paper.what}
                      disabled={!onPapers || busy}
                      className={styles["paper"]}
                      onClick={() => void togglePaper(paper.kind)}
                    >
                      {paper.name}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </Plate>

        <Plate
          tone="paper"
          id="record"
          className={cn(styles["side"], styles["span"])}
        >
          <Rows label="Stays true" lead={model.staysTrue.statement}>
            {facts.map((line) => (
              <Row
                key={line.id}
                lead={line.says}
                detail={`${line.about} · ${line.behind}`}
                weight={line.weight}
                broken={!line.holds}
              />
            ))}
          </Rows>
          {model.staysTrue.more ? (
            <Link
              href={model.staysTrue.more.href}
              className={styles["noteLink"]}
            >
              {model.staysTrue.more.label}
            </Link>
          ) : !model.connected ? (
            <Link href="/app/import" className={styles["noteLink"]}>
              Connect GitHub to add your projects
            </Link>
          ) : null}
        </Plate>

        <Plate tone="ink" as="footer" className={styles["ground"]}>
          <div>
            <p className={styles["statement"]}>{model.name}</p>
            <p className={cn(styles["meta"], styles["quiet"])}>
              {model.groundLine}
            </p>
          </div>
          <div className={styles["stack"]}>
            <StackChart
              series={model.series.map((count) =>
                Math.ceil(count / model.perSquare),
              )}
              width={1344}
              cell={6}
              gap={2}
              columnsPerDay={5}
              weekGap={0}
              latestDays={model.latestDays}
              label={model.groundLine}
              className={styles["skyline"]}
            />
            <div aria-hidden className={cn(styles["months"], styles["quiet"])}>
              {model.marks.map((mark, index) => (
                <span key={`${mark}-${index}`}>{mark}</span>
              ))}
            </div>
          </div>
        </Plate>
      </div>
    </div>
  );
}
