"use client";

import { useState, type CSSProperties } from "react";

import styles from "./FirstStep.module.css";
import { SourceAdder } from "./panes";
import { WaitingSources, waitsUnread } from "./WaitingSource";

import { Button } from "@/components/ui/Button";
import type { YourProject } from "@/profile/public/record/ownerActions";
import { SharingChip } from "@/profile/public/record/Share";
import { STAGE, STAGE_ORDER } from "@/profile/public/record/words";

/**
 * A builder's first sitting (12/14): no project of theirs reads a source
 * yet, so the measures table would be a row of blanks. Instead, one thing at
 * a time: the project they just kept, set large, its Stage as a track, and
 * one question, where it lives. Once a source is read, the track fills to
 * the Stage that source proves, said in place, and the table waits until
 * they ask for it.
 */
export function FirstStep({
  item,
  onAdded,
  onDone,
}: {
  item: YourProject;
  onAdded: () => void;
  onDone: () => void;
}) {
  const [read, setRead] = useState<string | null>(null);
  const at = STAGE_ORDER.indexOf(item.project.stage);
  // The reload that carries the new Stage lands after the source is read.
  const landed =
    read !== null &&
    item.project.sources.some((source) => !waitsUnread(source));
  // A pasted channel, package or events page waits on its code before it is read.
  const waitingLabel = item.project.sources.find(waitsUnread)?.label ?? null;
  const waiting = waitingLabel !== null;

  return (
    <section className={styles["step"]} aria-labelledby="first-step-name">
      <p className={styles["kept"]}>
        Yours{" "}
        <SharingChip projectId={item.project.id} name={item.project.name} />
      </p>
      <h2 id="first-step-name" className={styles["name"]}>
        {item.project.name}
      </h2>

      <ol
        className={styles["track"]}
        aria-label={`Stage: ${STAGE[item.project.stage].word}`}
      >
        {STAGE_ORDER.map((stage, index) => (
          <li
            key={stage}
            data-on={index <= at ? "" : undefined}
            style={{ "--i": index } as CSSProperties}
          >
            <span className={styles["bar"]} aria-hidden="true" />
            <span className={styles["word"]}>{STAGE[stage].word}</span>
          </li>
        ))}
      </ol>

      {waiting ? (
        <div className={styles["ask"]}>
          <h3 className={styles["question"]}>Is it yours?</h3>
          <WaitingSources
            projectId={item.project.id}
            sources={item.project.sources}
            onChecked={(confirmed) => {
              if (confirmed) {
                setRead(waitingLabel);
              }
              onAdded();
            }}
          />
        </div>
      ) : read === null ? (
        <div className={styles["ask"]}>
          <h3 className={styles["question"]}>Where does it live?</h3>
          <SourceAdder
            projectId={item.project.id}
            focus
            quiet
            onAdded={(label) => {
              setRead(label);
              onAdded();
            }}
          />
          <p className={styles["quiet"]}>
            Nothing built yet? It stays an Idea.
          </p>
        </div>
      ) : (
        <div className={styles["landed"]} role="status">
          {landed ? (
            <>
              <p className={styles["verdict"]}>
                {at > 0 ? `${STAGE[item.project.stage].word}.` : "Connected."}
              </p>
              <p className={styles["quiet"]}>
                {at > 0
                  ? `Read from ${read}. It measures itself from here.`
                  : `${read} is connected. Its Stage moves when it shows more.`}
              </p>
              <Button onClick={onDone}>See it measured</Button>
            </>
          ) : (
            <p className={styles["quiet"]}>Reading {read}…</p>
          )}
        </div>
      )}
    </section>
  );
}
