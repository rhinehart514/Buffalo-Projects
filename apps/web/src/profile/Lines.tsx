"use client";

import Link from "next/link";
import { useState } from "react";

import styles from "./Instrument.module.css";
import type { PanelLine } from "./tableModel";
import type { ProfileActions } from "./useProfile";

import { say } from "@/components/patterns/Say/say";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { Icon } from "@/components/ui/Icon";
import { cn } from "@/lib/utils";

function LineMove({
  line,
  actions,
}: {
  line: PanelLine;
  actions: ProfileActions;
}) {
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const question = line.question;
  if (line.action) {
    return line.action.href.startsWith("/") ? (
      <Link href={line.action.href} className={styles["textMove"]}>
        {line.action.label}
      </Link>
    ) : (
      <a
        href={line.action.href}
        target="_blank"
        rel="noreferrer"
        className={styles["textMove"]}
      >
        {line.action.label}
      </a>
    );
  }
  if (
    question &&
    question.onYes?.kind !== "reply" &&
    question.onYes?.kind !== "seen"
  ) {
    return (
      <button
        type="button"
        className={styles["quiet"]}
        data-size="small"
        disabled={busy}
        onClick={() => {
          setBusy(true);
          actions
            .answer(question, "yes")
            .catch(() =>
              say({
                text: "Couldn’t save your answer. Try again.",
                keep: true,
                irreversible: true,
              }),
            )
            .finally(() => setBusy(false));
        }}
      >
        {question.yes}
      </button>
    );
  }
  if (!line.linkFor && !line.takeBack) {
    return null;
  }
  const exchangeId = line.linkFor ?? line.takeBack ?? "";
  return (
    <span className={styles["actions"]} style={{ gap: 4, flex: "none" }}>
      <button
        type="button"
        className={styles["quiet"]}
        data-size="small"
        onClick={() => {
          void actions.link(exchangeId).then(
            (url) => {
              void navigator.clipboard.writeText(url).then(
                () => {
                  setCopied(true);
                  window.setTimeout(() => setCopied(false), 2000);
                  say({ text: "Their link is copied", irreversible: true });
                },
                () =>
                  say({
                    text: "Couldn’t copy the link. Try again.",
                    keep: true,
                    irreversible: true,
                  }),
              );
            },
            () =>
              say({
                text: "Couldn’t make the link. Try again.",
                keep: true,
                irreversible: true,
              }),
          );
        }}
      >
        <Icon name={copied ? "check" : "link"} size={14} />
        {copied ? "Copied" : "Copy their link"}
      </button>
      {line.takeBack ? (
        // Taking a link back can't be undone, so it is asked twice.
        <ConfirmButton
          label="Take back"
          confirm="Take back the link"
          keep="Keep it"
          busy={busy}
          onConfirm={() => {
            setBusy(true);
            void actions
              .takeBack(exchangeId)
              .then(
                () =>
                  say({
                    text: "Link closed. They can no longer open it.",
                    irreversible: true,
                  }),
                () =>
                  say({
                    text: "Couldn’t take the link back. It still opens.",
                    keep: true,
                    irreversible: true,
                  }),
              )
              .finally(() => setBusy(false));
          }}
        />
      ) : null}
    </span>
  );
}

/** Lines under a person: what it is, who and when, and one move. */
export function Lines({
  lines,
  actions,
  label,
}: {
  lines: readonly PanelLine[];
  actions: ProfileActions;
  label: string;
}) {
  return (
    <ul className={styles["lines"]} aria-label={label}>
      {lines.map((line) => (
        <li key={line.id} className={styles["line"]}>
          <span className={styles["lineText"]}>
            <span className={styles["lead"]}>{line.lead}</span>
            <span className={styles["lineMeta"]}>
              {line.state ? (
                <span
                  key={line.state.word}
                  className={cn(styles["word"], styles["swap"])}
                  data-tone={line.state.tone}
                >
                  {line.state.word}
                </span>
              ) : null}
              <span className={styles["mono"]}>
                {[line.detail, line.note].filter(Boolean).join(" · ")}
              </span>
            </span>
          </span>
          <LineMove line={line} actions={actions} />
        </li>
      ))}
    </ul>
  );
}
