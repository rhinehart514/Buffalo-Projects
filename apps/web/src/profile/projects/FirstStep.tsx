"use client";

import { useState } from "react";

import styles from "./FirstStep.module.css";
import { SourceAdder } from "./panes";
import { WaitingSources, waitsUnread } from "./WaitingSource";

import { Link } from "@/components/common/Link";
import { Button } from "@/components/ui/Button";
import type { YourProject } from "@/profile/public/record/ownerActions";
import { SharingChip } from "@/profile/public/record/Share";
import { STAGE, STAGE_ORDER } from "@/profile/public/record/words";

/**
 * A builder's first sitting: nothing of theirs reads a source yet, so a table
 * of measures would be blanks. One blue card asks the one thing that moves
 * it, where it lives, and says in the same place what that source proved.
 */
export function FirstStep({
  item,
  onAdded,
  onDone,
  named = false,
}: {
  item: YourProject;
  /** The page already says which project this is. */
  named?: boolean;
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

  const kicker = (
    <p className={styles["kicker"]}>
      {named ? (
        "Do this first"
      ) : (
        <>
          <Link href={item.project.path}>{item.project.name}</Link>
          <SharingChip projectId={item.project.id} name={item.project.name} />
        </>
      )}
    </p>
  );

  return (
    <section
      className={styles["step"]}
      aria-label={`${item.project.name}, do this first`}
    >
      {waiting ? (
        <>
          <div className={styles["lead"]}>
            {kicker}
            <h2 className={styles["question"]}>Is it yours?</h2>
          </div>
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
        </>
      ) : read === null ? (
        <>
          <div className={styles["lead"]}>
            {kicker}
            <h2 className={styles["question"]}>Where does it live?</h2>
          </div>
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
        </>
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
