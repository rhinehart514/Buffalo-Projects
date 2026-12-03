"use client";

import { useId, useState, type ReactNode } from "react";

import s from "./SourceRow.module.css";

import { Button } from "@/components/ui/Button";
import { StatusWord } from "@/components/ui/StatusWord";
import { AnimatedDisclosureIcon } from "@/icons";

export type SourceStatus = { word: string; good?: boolean };

function State({ status }: { status: SourceStatus }) {
  return (
    <StatusWord
      status={status.good ? "done" : "idle"}
      className={s["statusWord"]}
    >
      {status.word}
    </StatusWord>
  );
}

/**
 * One source, on the page's left edge: its name, a few words on what it is,
 * its state as a coloured word and one action. Collapsible rows open on their
 * whole header line; the rest show their action to the right.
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
  detail?: string;
  status?: SourceStatus;
  /** Beside the status on a plain row. */
  action?: ReactNode;
  /** What it does, in a few words. */
  says?: ReactNode;
  collapsible?: boolean;
  children?: ReactNode;
}) {
  const [open, setOpen] = useState(!collapsible);
  const bodyId = useId();
  if (!collapsible) {
    return (
      <div className={s["row"]}>
        <div className={s["rowText"]}>
          <p className={s["name"]}>
            {name}
            {detail ? <span className={s["note"]}> {detail}</span> : null}
          </p>
          {says ? <p className={s["says"]}>{says}</p> : null}
          {children}
        </div>
        {status ? <State status={status} /> : null}
        {action}
      </div>
    );
  }
  return (
    <div className={s["source"]}>
      <Button
        type="button"
        variant="ghost"
        size="content"
        aria-expanded={open}
        aria-controls={bodyId}
        onClick={() => setOpen((value) => !value)}
        className={s["head"]}
      >
        <span className={s["headName"]}>{name}</span>
        {detail ? <span className={s["headDetail"]}>{detail}</span> : null}
        {status ? <State status={status} /> : null}
        <AnimatedDisclosureIcon
          open={open}
          size={16}
          className={s["chevron"] ?? ""}
        />
      </Button>
      <div id={bodyId} hidden={!open} className={s["body"]}>
        {says ? <p className={s["says"]}>{says}</p> : null}
        {children}
        {action ? <div>{action}</div> : null}
      </div>
    </div>
  );
}
