"use client";

import { useState } from "react";

import list from "./Lists.module.css";
import { Line } from "./OfferingComposer";
import { SendPanel } from "./SendPanel";
import type { PersonRef, ProjectRow } from "./tableModel";
import type { ProfileActions } from "./useProfile";

import { Sheet, sheet } from "@/components/patterns/Sheet";
import { Button } from "@/components/ui/Button";
import { Thumb } from "@/components/ui/Thumb";
import { cn } from "@/lib/utils";

/**
 * Send one of your projects: with one to send, straight to the send sheet;
 * with more, first a sheet to choose which, then the send sheet for it. Who it
 * goes to is filled in when that is already known.
 */
export function SendPick({
  rows,
  to,
  known,
  actions,
  onClose,
}: {
  rows: readonly ProjectRow[];
  to?: string | undefined;
  known: readonly PersonRef[];
  actions: ProfileActions;
  onClose: () => void;
}) {
  const [choice, setChoice] = useState<string>(rows[0]?.id ?? "");
  const [picked, setPicked] = useState<ProjectRow | null>(
    rows.length === 1 ? (rows[0] ?? null) : null,
  );
  if (picked) {
    return (
      <SendPanel
        rows={[picked]}
        to={to}
        known={known}
        actions={actions}
        onClose={onClose}
      />
    );
  }
  const first = to?.split(" ")[0];
  return (
    <Sheet
      title={first ? `Send ${first} a project` : "Send a project"}
      onClose={onClose}
    >
      <form
        className={sheet["composer"]}
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          setPicked(rows.find((row) => row.id === choice) ?? null);
        }}
      >
        <div className={sheet["body"]}>
          <Line label="Which project">
            <div
              className={sheet["offers"]}
              role="group"
              aria-label="Which project"
            >
              {rows.map((row) => (
                <button
                  key={row.id}
                  type="button"
                  className={cn(sheet["chip"], list["pickChip"])}
                  aria-pressed={choice === row.id}
                  onClick={() => setChoice(row.id)}
                >
                  <Thumb
                    name={row.name}
                    picture={row.picture}
                    mark={row.icon}
                    size="cover"
                  />
                  {row.name}
                </button>
              ))}
            </div>
          </Line>
        </div>
        <div className={sheet["foot"]}>
          <p className={sheet["promise"]}>
            Next you say who it’s for, and get a link to hand them.
          </p>
          <Button variant="move-quiet" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="move" type="submit" disabled={!choice}>
            Next
          </Button>
        </div>
      </form>
    </Sheet>
  );
}
