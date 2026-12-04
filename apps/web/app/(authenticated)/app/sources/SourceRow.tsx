"use client";

import { useId, useState, type ReactNode } from "react";

import s from "./SourceRow.module.css";

import { Button } from "@/components/ui/Button";
import { Freshness } from "@/components/ui/Freshness";
import { Mark } from "@/components/ui/Mark";
import { StatusWord } from "@/components/ui/StatusWord";
import { AnimatedDisclosureIcon, Calendar, Rss, Webhook } from "@/icons";
import { SourceMark, type SourceMarkName } from "@/icons/SourceMark";
import { ago } from "@/projectImport/model";

export type SourceStatus = {
  word: string;
  /** Connected and working: said in the live ink. */
  good?: boolean;
  /** Its last read went wrong: said in the error ink. */
  failed?: boolean;
};

/**
 * What a source looks like at the start of its row: the service's own logo
 * when the repo holds it, else a plain glyph for a kind of source (a webhook,
 * a feed, a calendar), else the service's two letters on the well. Never a
 * logo fetched from elsewhere or drawn for the occasion.
 */
export type SourceMarkKind =
  | { logo: SourceMarkName }
  | { glyph: "webhook" | "rss" | "calendar" }
  | { letters: string };

const GLYPHS = { webhook: Webhook, rss: Rss, calendar: Calendar } as const;

function Tile({ mark, name }: { mark: SourceMarkKind; name: string }) {
  if ("letters" in mark) {
    return <Mark name={mark.letters} />;
  }
  const Glyph = "glyph" in mark ? GLYPHS[mark.glyph] : null;
  return (
    <span className={s["tile"]} aria-hidden data-source={name}>
      {"logo" in mark ? (
        <SourceMark source={mark.logo} />
      ) : Glyph ? (
        <Glyph size={20} />
      ) : null}
    </span>
  );
}

/** A read in the last day and a half is current; anything older is stale. */
const CURRENT_FOR_MS = 36 * 3_600_000;

/** When a source last read: a Freshness mark and how long ago, or never. */
function LastRead({ at }: { at: string | null }) {
  if (!at) {
    return <span className={s["never"]}>Never read</span>;
  }
  const current = Date.now() - Date.parse(at) < CURRENT_FOR_MS;
  const since = ago(at);
  return (
    <span className={s["read"]}>
      <Freshness
        size="sm"
        state={current ? "current" : "stale"}
        label={`Last read ${since} ago`}
      />
      <time dateTime={at} aria-hidden>
        {since} ago
      </time>
    </span>
  );
}

/**
 * One source, in the one shape every source on the page takes: its mark, its
 * name with a line under it, its state as a word, when it last read, its one
 * action, then a slot that opens what is under it (empty when nothing is).
 * The columns line up down the card.
 */
export function SourceRow({
  mark,
  name,
  detail,
  status,
  lastRead,
  action,
  says,
  collapsible = false,
  open: controlled,
  children,
}: {
  mark: SourceMarkKind;
  name: string;
  /** The line under the name: who it is, or what it does. */
  detail?: string | undefined;
  status?: SourceStatus | undefined;
  /**
   * When it last read, for a source that reads on a schedule or on demand:
   * null for never. Left out for a source that is only ever posted into.
   */
  lastRead?: string | null | undefined;
  /** The row's one action, in the action column. */
  action?: ReactNode;
  /** What it does or what is wrong, in a sentence, under the row. */
  says?: ReactNode;
  /** Whether what is under it waits behind the slot at the end. */
  collapsible?: boolean;
  /** Holds what is under it open from outside, such as while a form is up. */
  open?: boolean | undefined;
  children?: ReactNode;
}) {
  const [openHere, setOpen] = useState(false);
  const open = controlled ?? openHere;
  const bodyId = useId();
  const hasBody = Boolean(says) || Boolean(children);
  const folds = collapsible && hasBody && controlled === undefined;
  const shown = hasBody && (!collapsible || open);
  return (
    <div className={s["source"]}>
      <div className={s["row"]}>
        <span className={s["mark"]}>
          <Tile mark={mark} name={name} />
        </span>
        <div className={s["text"]}>
          <p className={s["name"]}>{name}</p>
          {detail ? <p className={s["detail"]}>{detail}</p> : null}
        </div>
        <span className={s["state"]}>
          {status ? (
            <StatusWord
              status={status.failed ? "failed" : status.good ? "done" : "idle"}
            >
              {status.word}
            </StatusWord>
          ) : null}
          {lastRead !== undefined ? <LastRead at={lastRead} /> : null}
        </span>
        <span className={s["action"]}>{action}</span>
        <span className={s["more"]}>
          {folds ? (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-expanded={open}
              aria-controls={bodyId}
              aria-label={`${open ? "Hide" : "Show"} ${name} details`}
              onClick={() => setOpen((value) => !value)}
            >
              <AnimatedDisclosureIcon open={open} size={16} />
            </Button>
          ) : null}
        </span>
      </div>
      {hasBody ? (
        <div id={bodyId} hidden={!shown} className={s["body"]}>
          {says ? <p className={s["says"]}>{says}</p> : null}
          {children}
        </div>
      ) : null}
    </div>
  );
}
