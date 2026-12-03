"use client";

import { useId, useState } from "react";

import type { LinkMove, LinkView } from "../contracts";

import styles from "./LinkSheet.module.css";
import { linkWords } from "./linkWords";

import { FormPage } from "@/components/patterns/FormPage";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Plate } from "@/components/ui/Plate";
import { Textarea } from "@/components/ui/Textarea";

/**
 * The one screen the other side sees. They answer, sign, decline or confirm a
 * payment here with no account. It shows only this exchange.
 */
export function LinkSheet({
  view,
  onMove,
}: {
  view: LinkView;
  /** Resolves once the move is recorded; rejects with a message to show. */
  onMove: (move: LinkMove) => Promise<void>;
}) {
  const id = useId();
  const [note, setNote] = useState("");
  const [address, setAddress] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const words = linkWords(view);
  const can = new Set(view.can);

  async function move(did: LinkMove["did"]) {
    setBusy(true);
    setProblem(null);
    try {
      await onMove({
        did,
        note: note.trim() || undefined,
        address: did === "signed" ? address.trim() || undefined : undefined,
      });
      setNote("");
    } catch (error) {
      setProblem(
        error instanceof Error && error.message
          ? error.message
          : "That didn’t go through. Try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <FormPage maxWidth={704}>
      <Plate variant="floating" as="section" className={styles["sheet"]}>
        <p className={styles["label"]}>{words.label}</p>
        <h1 className={styles["subject"]}>{view.subject}</h1>
        {words.terms.length > 0 ? (
          <ul className={styles["lines"]} aria-label="Terms">
            {words.terms.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        ) : null}
        {words.history.length > 0 ? (
          <ul className={styles["lines"]} aria-label="So far">
            {words.history.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        ) : null}
        <div className={styles["act"]} aria-live="polite">
          {words.now ? <p>{words.now}</p> : null}
          {can.has("answered") ? (
            <label className={styles["field"]} htmlFor={`${id}-note`}>
              <span className={styles["label"]}>Your answer</span>
              <Textarea
                id={`${id}-note`}
                rows={4}
                maxLength={2000}
                value={note}
                onChange={(event) => setNote(event.target.value)}
              />
            </label>
          ) : null}
          {can.has("signed") ? (
            <label className={styles["field"]} htmlFor={`${id}-note`}>
              <span className={styles["label"]}>Your full name</span>
              <Input
                id={`${id}-note`}
                maxLength={160}
                autoComplete="name"
                value={note}
                onChange={(event) => setNote(event.target.value)}
              />
            </label>
          ) : null}
          {can.has("signed") ? (
            <label className={styles["field"]} htmlFor={`${id}-address`}>
              <span className={styles["label"]}>
                Your mailing address, if you want it on the agreement
              </span>
              <Input
                id={`${id}-address`}
                maxLength={300}
                autoComplete="street-address"
                value={address}
                onChange={(event) => setAddress(event.target.value)}
              />
            </label>
          ) : null}
          <div className={styles["actions"]}>
            {can.has("answered") ? (
              <Button
                size="lg"
                disabled={busy || !note.trim()}
                onClick={() => void move("answered")}
              >
                Send answer
              </Button>
            ) : null}
            {can.has("signed") ? (
              <Button
                size="lg"
                disabled={busy || !note.trim()}
                onClick={() => void move("signed")}
              >
                Sign
              </Button>
            ) : null}
            {can.has("paid") ? (
              <Button
                size="lg"
                disabled={busy}
                onClick={() => void move("paid")}
              >
                I’ve paid
              </Button>
            ) : null}
            {can.has("declined") ? (
              <Button
                size="lg"
                variant="secondary"
                disabled={busy}
                onClick={() => void move("declined")}
              >
                {view.kind === "agreement" ? "Decline" : "Can’t say"}
              </Button>
            ) : null}
          </div>
          {problem ? <p role="alert">{problem}</p> : null}
        </div>
        <p className={styles["foot"]}>
          Sent through Buffalo Projects. You don’t need an account, and{" "}
          {view.from} sees what you write here.
          {view.kind === "agreement"
            ? " This records what you both agreed. It isn’t legal advice."
            : ""}
        </p>
        {words.contents ? (
          <p className={styles["foot"]}>
            {words.contents}{" "}
            <a
              href="https://dol.ny.gov/freelance-worker-agreement"
              target="_blank"
              rel="noreferrer"
            >
              The state’s model contract
            </a>
          </p>
        ) : null}
      </Plate>
    </FormPage>
  );
}
