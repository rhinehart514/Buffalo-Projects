"use client";

import { useState } from "react";

import type { WantsModel } from "./contracts";
import styles from "./Workspace.module.css";

import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";
import {
  WANT_WORDS,
  wantKindSchema,
  type WantKind,
  type WantsInput,
} from "@/wants/contracts";

/**
 * What are you after? Tap as many as are true, in the order they matter. This
 * is the first thing a new person is asked, and it is asked again once what
 * they said has gone old.
 */
export function WantsPicker({
  wants,
  onSave,
  onCancel,
}: {
  wants: WantsModel;
  onSave: (input: WantsInput) => Promise<void>;
  /** Present when the picker was opened by choice, not because Home is asking. */
  onCancel?: () => void;
}) {
  const [chosen, setChosen] = useState<readonly WantKind[]>(wants.chosen);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  function toggle(want: WantKind) {
    setChosen((current) =>
      current.includes(want)
        ? current.filter((item) => item !== want)
        : [...current, want],
    );
  }

  async function save() {
    setBusy(true);
    setFailed(false);
    try {
      await onSave({ wants: [...chosen], terms: {} });
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles["stack"]}>
      <p className={styles["label"]}>
        {wants.chosen.length > 0 ? wants.prompt : "First, one question"}
      </p>
      <h1 className={styles["poster"]}>What are you after?</h1>
      <ul className={styles["choices"]} aria-label="What you are after">
        {wantKindSchema.options.map((want) => {
          const place = chosen.indexOf(want);
          return (
            <li key={want}>
              <button
                type="button"
                aria-pressed={place >= 0}
                className={cn(styles["choice"], styles["headline"])}
                onClick={() => toggle(want)}
              >
                {WANT_WORDS[want].choice}
                {place >= 0 && chosen.length > 1 ? (
                  <span className={styles["meta"]}> {place + 1}</span>
                ) : null}
              </button>
            </li>
          );
        })}
      </ul>
      <div className={styles["actions"]}>
        <Button
          size="lg"
          disabled={busy || chosen.length === 0}
          onClick={() => void save()}
        >
          {chosen.length > 1 ? "In that order" : "That’s it"}
        </Button>
        {onCancel ? (
          <Button size="lg" variant="secondary" onClick={onCancel}>
            Leave it
          </Button>
        ) : null}
      </div>
      <p
        className={cn(styles["meta"], styles["muted"])}
        role={failed ? "alert" : undefined}
      >
        {failed
          ? "That didn’t save. Try again."
          : "Only you see this. It decides what Buffalo Projects shows you first."}
      </p>
    </div>
  );
}
