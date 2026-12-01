"use client";

import Link from "next/link";
import { useState } from "react";

import { BUILDER_ENGAGEMENTS, sendEngagement } from "./engagementClient";
import styles from "./Instrument.module.css";
import { projectPath } from "./paths";
import type { ProjectRow } from "./tableModel";
import { waitingAbout, waitingAction, type Waiting } from "./waitingModel";

import { say } from "@/components/patterns/Say/say";
import { Button } from "@/components/ui/Button";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { ClientRequestError } from "@/lib/http/clientRequest";
import { cn } from "@/lib/utils";
import type { EngagementView } from "@/projectEngagements/contracts";

/** The row a waiting item belongs on: the project whose Work Project it names. */
export function rowFor(
  rows: readonly ProjectRow[],
  item: Pick<Waiting, "projectId">,
): ProjectRow | undefined {
  return rows.find((row) => row.workProjectId === item.projectId);
}

/**
 * Needs you: everything only the owner can move, across every project, at
 * the top of the board. A reply or an ask opens on its project, where it is
 * answered. A credit someone proposed is confirmed or declined right here,
 * since a credit on another builder's project has no page of the owner's.
 */
export function NeedsYou({
  waiting,
  rows,
  onChanged,
}: {
  waiting: readonly Waiting[];
  rows: readonly ProjectRow[];
  onChanged: () => void;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  // A credit is answered in place: confirmed, or declined after a second press.
  async function answer(view: EngagementView, action: "confirm" | "decline") {
    setBusy(view.id);
    try {
      await sendEngagement(BUILDER_ENGAGEMENTS, {
        action,
        id: view.id,
        expectedRevision: view.revision,
        note: "",
      });
      say({
        text: action === "confirm" ? "Confirmed." : "Declined.",
        irreversible: true,
      });
      onChanged();
    } catch (failure) {
      say({
        text:
          failure instanceof ClientRequestError
            ? failure.message
            : "That didn’t go through. Nothing changed.",
        keep: true,
        irreversible: true,
      });
    } finally {
      setBusy(null);
    }
  }
  if (waiting.length === 0) {
    return null;
  }
  return (
    <section
      className={cn(styles["section"], styles["needsYou"])}
      data-gap="tight"
      aria-labelledby="needs-you"
    >
      <div className={styles["sectionHead"]}>
        <h2 id="needs-you" className={styles["label"]}>
          Needs you ({waiting.length})
        </h2>
      </div>
      <ul className={styles["heldRows"]}>
        {waiting.map((item) => {
          const row = rowFor(rows, item);
          const where =
            item.kind === "credit" && item.view.viewer === "party"
              ? null
              : (row?.name ?? null);
          const words = (
            <span>
              <span className={styles["heldRowName"]}>
                {waitingAction(item)}
              </span>{" "}
              <span className={styles["label"]}>
                {[waitingAbout(item), where].filter(Boolean).join(" · ")}
              </span>
            </span>
          );
          return (
            <li key={`${item.kind}:${item.id}`}>
              {item.kind === "credit" ? (
                <div className={styles["heldRow"]}>
                  {words}
                  <span className={styles["actions"]}>
                    <Button
                      variant="move-quiet"
                      size="sm"
                      working={busy === item.id ? "Confirming" : undefined}
                      disabled={busy !== null}
                      onClick={() => void answer(item.view, "confirm")}
                    >
                      Confirm
                    </Button>
                    <ConfirmButton
                      label="Decline"
                      confirm="Decline it"
                      keep="Keep"
                      busy={busy !== null}
                      onConfirm={() => void answer(item.view, "decline")}
                    />
                  </span>
                </div>
              ) : row ? (
                <Link href={projectPath(row)} className={styles["heldRow"]}>
                  {words}
                  <span className={styles["heldRowWord"]}>Open</span>
                </Link>
              ) : (
                <div className={styles["heldRow"]}>{words}</div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
