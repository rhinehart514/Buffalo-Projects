"use client";

import { useId, useState, type ReactNode } from "react";

import s from "./SourceRow.module.css";

import { Button } from "@/components/ui/Button";
import { StatusWord } from "@/components/ui/StatusWord";
import { AnimatedDisclosureIcon } from "@/icons";

export type SourceStatus = { word: string; good?: boolean };

/**
 * One source, in the one shape every source on the page takes: its name with
 * a line under it, its state as a word, its one action, then a slot that
 * opens what is under it (empty when nothing is). The four columns line up
 * down the card.
 */
export function SourceRow({
  name,
  detail,
  status,
  action,
  says,
  collapsible = false,
  children,
}: {
  name: string;
  /** The line under the name: who it is, or what it does. */
  detail?: string | undefined;
  status?: SourceStatus | undefined;
  /** The row's one action, in the action column. */
  action?: ReactNode;
  /** What it does or what is wrong, in a sentence, under the row. */
  says?: ReactNode;
  /** Whether what is under it waits behind the slot at the end. */
  collapsible?: boolean;
  children?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const bodyId = useId();
  const hasBody = Boolean(says) || Boolean(children);
  const folds = collapsible && hasBody;
  const shown = hasBody && (!folds || open);
  return (
    <div className={s["source"]}>
      <div className={s["row"]}>
        <div className={s["text"]}>
          <p className={s["name"]}>{name}</p>
          {detail ? <p className={s["detail"]}>{detail}</p> : null}
        </div>
        <span className={s["status"]}>
          {status ? (
            <StatusWord status={status.good ? "done" : "idle"}>
              {status.word}
            </StatusWord>
          ) : null}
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
