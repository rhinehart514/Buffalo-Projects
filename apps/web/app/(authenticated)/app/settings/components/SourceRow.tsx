"use client";

import { useId, useState, type ReactNode } from "react";

import s from "./Settings.module.css";

import { Button } from "@/components/ui/Button";
import { AnimatedDisclosureIcon } from "@/icons";
import { cn } from "@/lib/utils";

export type SourceStatus = { word: string; good?: boolean };

function StatusWord({ status }: { status: SourceStatus }) {
  return (
    <span
      className={cn(s["statusWord"], status.good ? s["good"] : s["quietWord"])}
    >
      {status.word}
    </span>
  );
}

/**
 * One connection, on the page's left edge: its name, a few words on what it is,
 * and its state as a coloured word. Collapsible rows open on their whole
 * header line; the rest show their action to the right.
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
  /** What it does, in a sentence. */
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
        {status ? <StatusWord status={status} /> : null}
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
        className={cn("focus-blue", s["head"])}
      >
        <span className={s["headName"]}>{name}</span>
        {detail ? <span className={s["headDetail"]}>{detail}</span> : null}
        {status ? <StatusWord status={status} /> : null}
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
