"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import { HandOffSheet, type HandoffsRead } from "./HandOffSheet";
import styles from "./ProjectHandoffs.module.css";

import { Link } from "@/components/common/Link";
import { SectionHead } from "@/components/patterns/PageHead";
import { Button } from "@/components/ui/Button";
import { CheckCircle, UserCheck } from "@/icons";
import {
  closedOf,
  daysSince,
  doneWhenShort,
  partyName,
  partyNote,
  ruleLine,
  SHORT_DAY,
  useReadWhileOpen,
  waitedWords,
  whoseMove,
} from "@/profile/public/record/handoffWords";
import type { HandoffRead } from "@/projectRecord/handoffStore";
import { clientRequest } from "@/services/http/clientRequest";

/*
 * A project's handoffs (12/17, the switchboard): open ones first, each with
 * whose move it is, how long it has waited and the evidence that closes it;
 * finished ones say what closed them. "Hand off" opens the sheet that makes
 * one. Nothing here is sent anywhere: the other side's agent reads it.
 */

const SHOWN = 6;
const NONE: readonly HandoffRead[] = [];

type Read =
  | { readonly status: "loading" }
  | { readonly status: "failed" }
  | { readonly status: "ready"; readonly value: HandoffsRead };

/** A project's handoffs, read once for the page: Ahead shows what waits on you, the list the rest. */
export function useHandoffs(projectId: string) {
  const [read, setRead] = useState<Read>({ status: "loading" });

  const load = useCallback(async () => {
    try {
      const value = await clientRequest<HandoffsRead>(
        `/api/projects/${encodeURIComponent(projectId)}/handoffs?state=all`,
        { cache: "no-store" },
      );
      setRead({ status: "ready", value });
    } catch {
      setRead((held) =>
        held.status === "ready" ? held : { status: "failed" },
      );
    }
  }, [projectId]);

  useEffect(() => {
    void load();
  }, [load]);

  const handoffs =
    (read.status === "ready" ? read.value : null)?.handoffs ?? NONE;
  // While one is open that a source can close, it may close on screen.
  useReadWhileOpen(
    load,
    handoffs.some((h) => h.turn !== "done" && h.closesWhen),
  );
  const yours = useMemo(
    () => handoffs.filter((h) => h.turn === "yours"),
    [handoffs],
  );
  return { read, load, yours };
}

export function ProjectHandoffs({
  projectId,
  canHand,
  held,
}: {
  projectId: string;
  /** Owners and contributors hand work off; a viewer only reads. */
  canHand: boolean;
  held: ReturnType<typeof useHandoffs>;
}) {
  const { read, load, yours } = held;
  const [handing, setHanding] = useState(false);
  const [all, setAll] = useState(false);
  const value = read.status === "ready" ? read.value : null;
  // What waits on you is a card in Ahead, not said twice.
  const handoffs = (value?.handoffs ?? []).filter((h) => h.turn !== "yours");
  const open = handoffs.filter((h) => h.turn !== "done").length;
  const shown = all ? handoffs : handoffs.slice(0, SHOWN);
  const now = new Date();

  return (
    <section className={styles["part"]} aria-labelledby="handoffs-head">
      <SectionHead
        id="handoffs-head"
        title="Handoffs"
        count={open || undefined}
        aside={
          canHand ? (
            <Button
              variant="secondary"
              size="xs"
              disabled={!value}
              onClick={() => setHanding(true)}
            >
              Hand off
            </Button>
          ) : null
        }
      />
      {read.status === "failed" ? (
        <p className={styles["none"]} role="status">
          Handoffs didn’t load.{" "}
          <Button variant="link" size="xs" onClick={() => void load()}>
            Try again
          </Button>
        </p>
      ) : value && !handoffs.length && !yours.length ? (
        <p className={styles["none"]}>
          Hand work to a teammate, your agent, or anyone by link. It closes
          itself when a source shows it done.
        </p>
      ) : (
        <ol className={styles["rows"]}>
          {shown.map((handoff) => (
            <HandoffRow
              key={handoff.id}
              handoff={handoff}
              people={value?.people ?? {}}
              now={now}
            />
          ))}
        </ol>
      )}
      {handoffs.length > SHOWN ? (
        <Button
          className={styles["more"]}
          variant="link"
          size="xs"
          onClick={() => setAll(!all)}
        >
          {all ? "Fewer" : `All ${handoffs.length}`}
        </Button>
      ) : null}
      {handing && value ? (
        // A sheet mounts inside the screen's instrument frame.
        <div data-instrument="">
          <HandOffSheet
            projectId={projectId}
            read={value}
            onClose={() => setHanding(false)}
            onMade={() => void load()}
          />
        </div>
      ) : null}
    </section>
  );
}

function HandoffRow({
  handoff,
  people,
  now,
}: {
  handoff: HandoffRead;
  people: HandoffsRead["people"];
  now: Date;
}) {
  const closed = closedOf(handoff, people);
  const finished = handoff.turn === "done";
  const note = partyNote(handoff.to, people);
  const rule = ruleLine(handoff);
  return (
    <li
      className={styles["row"]}
      data-done={finished ? "" : undefined}
      data-yours={handoff.turn === "yours" ? "" : undefined}
    >
      <div className={styles["what"]}>
        <Link href={`/h/${handoff.id}`} className={styles["ask"]}>
          {handoff.ask}
        </Link>
        {closed?.by === "evidence" ? (
          <span className={styles["evidence"]}>
            <CheckCircle size={14} aria-hidden="true" />
            <span>
              Closed by{" "}
              {closed.url ? (
                <a href={closed.url} rel="noreferrer" target="_blank">
                  {closed.title}
                </a>
              ) : (
                closed.title
              )}{" "}
              · {SHORT_DAY.format(new Date(closed.at))}
            </span>
          </span>
        ) : closed ? (
          <span className={styles["word"]}>
            <UserCheck size={14} aria-hidden="true" />
            <span>
              {closed.verb} {closed.who} ·{" "}
              {SHORT_DAY.format(new Date(closed.at))}
            </span>
          </span>
        ) : (
          <span className={styles["sub"]}>
            To {partyName(handoff.to, people)}
            {note ? ` (${note})` : ""}
            {handoff.closesWhen && !finished ? (
              <> · closes on {doneWhenShort(handoff.closesWhen)}</>
            ) : null}
          </span>
        )}
        {rule ? <span className={styles["sub"]}>{rule}</span> : null}
      </div>
      <span className={styles["whose"]}>{whoseMove(handoff, people)}</span>
      <span className={styles["age"]}>
        {finished ? "" : waitedWords(daysSince(handoff.updatedAt, now))}
      </span>
    </li>
  );
}
