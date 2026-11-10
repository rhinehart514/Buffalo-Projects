"use client";

import Link from "next/link";
import { Fragment, useState } from "react";

import type { PendingQuestion } from "./contracts";
import { OpenExchangeForm } from "./OpenExchangeForm";
import styles from "./ProjectTable.module.css";
import type {
  Cell,
  ColumnKey,
  Panel,
  PanelLine,
  ProjectRow,
  TableModel,
} from "./tableModel";
import { WantsPicker } from "./WantsPicker";

import { Plate } from "@/components/composition/Plate";
import { Row, Rows } from "@/components/composition/Rows";
import { Button } from "@/components/ui/Button";
import { Textarea } from "@/components/ui/Textarea";
import type { OpenExchange } from "@/exchanges/contracts";
import { cn } from "@/lib/utils";
import type { PaperKind } from "@/papers/contracts";
import type { WantsInput } from "@/wants/contracts";

export type Answer = "yes" | "no" | "decline";

type Selected = {
  readonly row: string;
  readonly column: ColumnKey | "next";
} | null;

export interface TableActions {
  /** Resolves when the answer has been acted on; rejects to keep the question. */
  readonly onAnswer: (
    question: PendingQuestion,
    answer: Answer,
    note?: string,
  ) => Promise<void>;
  readonly onWants: (input: WantsInput) => Promise<void>;
  readonly onOpen: (input: OpenExchange) => Promise<{ url: string | null }>;
  readonly onPapers: (held: readonly PaperKind[]) => Promise<void>;
  /** A fresh link to hand to the other side of one exchange. */
  readonly onLink: (exchangeId: string) => Promise<string>;
  readonly onAskLink: () => Promise<string>;
}

function CellText({ cell }: { cell: Cell }) {
  return (
    <span className={styles["cell"]} data-tone={cell.tone}>
      <span className={styles["value"]}>
        {cell.squares ? (
          <span aria-hidden className={styles["squares"]}>
            {cell.squares.map((level, index) => (
              <span key={index} data-level={level} />
            ))}
          </span>
        ) : null}
        {cell.marks ? (
          <span aria-hidden className={styles["marks"]}>
            {Array.from({ length: cell.marks.total }, (_, index) => (
              <span
                key={index}
                data-filled={index < (cell.marks?.filled ?? 0)}
              />
            ))}
          </span>
        ) : null}
        {cell.text}
      </span>
      {cell.sub ? <span className={styles["sub"]}>{cell.sub}</span> : null}
    </span>
  );
}

/** One question, answered in place: a yes, a not-yet, and a reply when it asks for words. */
function Question({
  question,
  onAnswer,
}: {
  question: PendingQuestion;
  onAnswer: TableActions["onAnswer"];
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
    <div className={styles["question"]}>
      {writing ? (
        <Textarea
          aria-label="Your answer"
          rows={3}
          maxLength={2000}
          value={reply}
          onChange={(event) => setReply(event.target.value)}
        />
      ) : null}
      <div className={styles["actions"]}>
        <Button
          disabled={busy || (writing && !reply.trim())}
          onClick={() => void answer("yes")}
        >
          {question.yes}
        </Button>
        {writing ? (
          <Button
            variant="secondary"
            disabled={busy}
            onClick={() => void answer("decline")}
          >
            Decline
          </Button>
        ) : null}
      </div>
      <p className={styles["quiet"]} role={failed ? "alert" : undefined}>
        {failed ? "That didn’t go through. Try again." : question.context}
      </p>
    </div>
  );
}

function LineActions({
  line,
  actions,
  onWrite,
}: {
  line: PanelLine;
  actions: TableActions;
  /** Open the place to write an answer, for a question that needs words. */
  onWrite: () => void;
}) {
  const [link, setLink] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const question = line.question;
  if (question) {
    return (
      <button
        type="button"
        disabled={busy}
        onClick={() => {
          if (question.onYes?.kind === "reply") {
            onWrite();
            return;
          }
          setBusy(true);
          void actions.onAnswer(question, "yes").finally(() => setBusy(false));
        }}
      >
        {question.onYes?.kind === "reply" ? "Answer" : question.yes}
      </button>
    );
  }
  if (line.action) {
    return line.action.href.startsWith("/") ? (
      <Link href={line.action.href}>{line.action.label}</Link>
    ) : (
      <a href={line.action.href} target="_blank" rel="noreferrer">
        {line.action.label}
      </a>
    );
  }
  if (!line.linkFor) {
    return null;
  }
  const exchangeId = line.linkFor;
  return link ? (
    <input
      readOnly
      value={link}
      aria-label="Link to send"
      className={styles["link"]}
      onFocus={(event) => event.currentTarget.select()}
    />
  ) : (
    <button
      type="button"
      onClick={() => {
        void actions.onLink(exchangeId).then(setLink, () => setLink(null));
      }}
    >
      Get the link
    </button>
  );
}

/**
 * The profile as one table. Each row is something the person is moving
 * forward, each column a capability, each cell that capability's latest
 * result. Selecting a cell opens it beside the table; the one thing a row
 * needs is in its last column. There are no rules: the columns hold because
 * every row shares them, and the bands are named once above their columns.
 */
export function ProjectTable({
  model,
  actions,
}: {
  model: TableModel;
  actions: TableActions;
}) {
  const [selected, setSelected] = useState<Selected>(null);
  const [changingWants, setChangingWants] = useState(false);
  const [starting, setStarting] = useState<{
    kind: "ask" | "agreement";
    projectId?: string | undefined;
  } | null>(null);
  const [busyPaper, setBusyPaper] = useState(false);

  const columns = model.bands.flatMap((band) => band.columns);
  // The first column of each band stands a little apart from the band before it.
  const bandStarts = new Set(
    model.bands.flatMap((band) => band.columns.slice(0, 1).map((c) => c.key)),
  );
  const row = selected
    ? model.rows.find((item) => item.id === selected.row)
    : undefined;
  const panel: Panel | undefined =
    row && selected && selected.column !== "next"
      ? row.panels[selected.column]
      : undefined;
  const column =
    selected && selected.column !== "next"
      ? columns.find((item) => item.key === selected.column)
      : undefined;
  const askingWants = changingWants || model.askWants;

  async function togglePaper(kind: PaperKind) {
    const held = new Set(
      model.open.papers.filter((paper) => paper.held).map((p) => p.kind),
    );
    if (held.has(kind)) {
      held.delete(kind);
    } else {
      held.add(kind);
    }
    setBusyPaper(true);
    try {
      await actions.onPapers([...held]);
    } finally {
      setBusyPaper(false);
    }
  }

  function open(next: ProjectRow, key: ColumnKey) {
    const cell = next.cells[key];
    const target = next.panels[key];
    if (cell.tone === "offer" && (key === "asked" || key === "agreed")) {
      setStarting({
        kind: key === "asked" ? "ask" : "agreement",
        projectId: next.projectId,
      });
      return;
    }
    if (cell.tone === "offer" && key === "open") {
      setChangingWants(true);
      return;
    }
    if (target) {
      setSelected({ row: next.id, column: key });
    }
  }

  const detail =
    row && selected ? (
      <Plate
        tone="raised"
        as="aside"
        aria-label={`${row.name}: ${column?.label ?? "Next"}`}
        className={styles["panel"]}
      >
        <div className={styles["panelHead"]}>
          <p className={styles["quiet"]}>
            {row.name} · {column?.label ?? "Next"}
          </p>
          <button
            type="button"
            className={styles["textAction"]}
            onClick={() => setSelected(null)}
          >
            Close
          </button>
        </div>
        {selected.column === "next" && row.next.question ? (
          <>
            <h2 className={styles["panelLead"]}>{row.next.text}</h2>
            <Question
              key={row.next.question.id}
              question={row.next.question}
              onAnswer={async (question, answer, note) => {
                await actions.onAnswer(question, answer, note);
                setSelected(null);
              }}
            />
          </>
        ) : panel ? (
          <>
            <h2 className={styles["panelLead"]}>{panel.lead}</h2>
            {column ? <p className={styles["quiet"]}>{column.says}</p> : null}
            {panel.lines.length > 0 ? (
              <Rows label={panel.title} quiet>
                {panel.lines.map((line) => (
                  <Row
                    key={line.id}
                    lead={line.lead}
                    detail={line.detail}
                    note={line.note}
                    figure={line.figure}
                    action={
                      <LineActions
                        line={line}
                        actions={actions}
                        onWrite={() =>
                          setSelected({ row: row.id, column: "next" })
                        }
                      />
                    }
                  />
                ))}
              </Rows>
            ) : null}
            {selected.column === "open" && model.open.papers.length > 0 ? (
              <section aria-label="Your papers" className={styles["papers"]}>
                <p className={styles["quiet"]}>
                  Your papers. Tap the ones you hold.
                </p>
                <ul>
                  {model.open.papers.map((paper) => (
                    <li key={paper.kind}>
                      <button
                        type="button"
                        aria-pressed={paper.held}
                        title={paper.what}
                        disabled={busyPaper}
                        onClick={() => void togglePaper(paper.kind)}
                      >
                        {paper.name}
                        <span>{paper.held ? "held" : "not yet"}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
            {panel.start ? (
              <button
                type="button"
                className={styles["textAction"]}
                onClick={() =>
                  setStarting({
                    kind: panel.start === "ask" ? "ask" : "agreement",
                    projectId: row.projectId,
                  })
                }
              >
                {panel.start === "ask"
                  ? "Ask someone else"
                  : "Agree on more work"}
              </button>
            ) : null}
          </>
        ) : null}
      </Plate>
    ) : null;

  return (
    <div className={styles["frame"]}>
      <header className={styles["head"]}>
        <h1 className={styles["name"]}>{model.name}</h1>
        {askingWants ? (
          <Plate tone="raised" className={styles["asking"]}>
            <WantsPicker
              wants={{
                chosen: model.wants.wants,
                line: model.sentence,
                ask: true,
                prompt: "Still what you’re after?",
              }}
              onSave={async (input) => {
                await actions.onWants({ ...input, terms: model.wants.terms });
                setChangingWants(false);
              }}
              onCancel={
                changingWants ? () => setChangingWants(false) : undefined
              }
            />
          </Plate>
        ) : (
          <p className={styles["sentence"]}>
            {model.sentence}{" "}
            <button
              type="button"
              className={styles["textAction"]}
              onClick={() => setChangingWants(true)}
            >
              Change
            </button>
          </p>
        )}
        <div className={styles["start"]}>
          {starting ? (
            <div className={styles["compose"]}>
              <OpenExchangeForm
                key={`${starting.kind}:${starting.projectId ?? ""}`}
                initialKind={starting.kind}
                projects={model.projects}
                defaultProjectId={starting.projectId}
                onOpen={actions.onOpen}
                onAskLink={actions.onAskLink}
                onClose={() => setStarting(null)}
              />
            </div>
          ) : (
            <>
              <button
                type="button"
                className={styles["act"]}
                onClick={() => setStarting({ kind: "ask" })}
              >
                Ask someone
              </button>
              <button
                type="button"
                className={styles["act"]}
                onClick={() => setStarting({ kind: "agreement" })}
              >
                Agree on work
              </button>
              {!model.connected ? (
                <Link href="/app/import" className={styles["act"]}>
                  Connect GitHub
                </Link>
              ) : null}
            </>
          )}
        </div>
      </header>

      <div className={styles["body"]}>
        <div className={styles["board"]}>
          <table className={styles["table"]}>
            <thead>
              <tr className={styles["bands"]}>
                <th scope="col" />
                {model.bands.map((band) => (
                  <th
                    key={band.label}
                    scope="colgroup"
                    colSpan={band.columns.length}
                    data-band="start"
                  >
                    {band.label}
                  </th>
                ))}
                <th scope="col" />
              </tr>
              <tr className={styles["columns"]}>
                <th scope="col">Moving forward</th>
                {columns.map((item) => (
                  <th
                    key={item.key}
                    scope="col"
                    title={item.says}
                    data-align={item.align}
                    data-band={bandStarts.has(item.key) ? "start" : undefined}
                  >
                    {item.label}
                  </th>
                ))}
                <th scope="col">Next</th>
              </tr>
            </thead>
            <tbody>
              {model.rows.map((item) => (
                <Fragment key={item.id}>
                  <tr
                    data-selected={
                      selected?.row === item.id ? "true" : undefined
                    }
                  >
                    <th scope="row" className={styles["project"]}>
                      <span className={styles["projectName"]}>{item.name}</span>
                      <span className={styles["quiet"]}>{item.sub}</span>
                    </th>
                    {columns.map((col) => {
                      const cell = item.cells[col.key];
                      const opens =
                        Boolean(item.panels[col.key]) || cell.tone === "offer";
                      return (
                        <td
                          key={col.key}
                          data-label={col.label}
                          data-align={col.align}
                          data-band={
                            bandStarts.has(col.key) ? "start" : undefined
                          }
                          data-empty={cell.text === "" ? "true" : undefined}
                        >
                          {opens && cell.text !== "" ? (
                            <button
                              type="button"
                              className={styles["cellButton"]}
                              aria-pressed={
                                selected?.row === item.id &&
                                selected.column === col.key
                              }
                              onClick={() => open(item, col.key)}
                            >
                              <CellText cell={cell} />
                            </button>
                          ) : (
                            <CellText cell={cell} />
                          )}
                        </td>
                      );
                    })}
                    <td data-label="Next" className={styles["next"]}>
                      {item.next.question ? (
                        <button
                          type="button"
                          className={styles["nextButton"]}
                          aria-pressed={
                            selected?.row === item.id &&
                            selected.column === "next"
                          }
                          onClick={() =>
                            setSelected({ row: item.id, column: "next" })
                          }
                        >
                          {item.next.text}
                        </button>
                      ) : item.next.href ? (
                        <Link
                          href={item.next.href}
                          className={styles["nextLink"]}
                        >
                          {item.next.text}
                        </Link>
                      ) : (
                        <span
                          className={styles["cell"]}
                          data-tone={item.next.tone}
                        >
                          {item.next.text}
                        </span>
                      )}
                    </td>
                  </tr>
                  {selected?.row === item.id ? (
                    <tr className={styles["detailRow"]} data-selected="true">
                      <td colSpan={columns.length + 2}>{detail}</td>
                    </tr>
                  ) : null}
                </Fragment>
              ))}
            </tbody>
          </table>
          {model.rows.length === 1 && !model.rows[0]?.next.text ? (
            <p className={styles["empty"]}>
              Nothing is moving yet. Connect GitHub, ask someone a question or
              agree on a piece of work, and it gets a row here.
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}

/** The board before there is a table to put on it: loading, failed, or no profile yet. */
export function TableState({
  failed,
  profileHref,
  onRetry,
}: {
  failed: boolean;
  /** Set when the account has no builder profile: where to make one. */
  profileHref?: string | undefined;
  onRetry: () => void;
}) {
  return (
    <div className={styles["frame"]}>
      <div
        className={cn(styles["board"], styles["state"])}
        role={failed ? "alert" : "status"}
        aria-busy={!failed && !profileHref}
      >
        {profileHref ? (
          <>
            <p>You don’t have a profile yet.</p>
            <p>
              This account manages a page but has no profile of its own. Add one
              and your table starts here.
            </p>
            <Link href={profileHref}>Add your profile</Link>
          </>
        ) : (
          <>
            <p>
              {failed ? "Your table couldn’t load." : "Reading your record…"}
            </p>
            {failed ? (
              <>
                <p>Check your connection and try again.</p>
                <button type="button" onClick={onRetry}>
                  Try again
                </button>
              </>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}
