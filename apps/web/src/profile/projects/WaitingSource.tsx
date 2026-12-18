"use client";

import { useState } from "react";

import { failed } from "./frame";
import styles from "./WaitingSource.module.css";

import { say } from "@/components/patterns/Say/say";
import { Button } from "@/components/ui/Button";
import { StatusWord } from "@/components/ui/StatusWord";
import {
  attachToProject,
  type YourProject,
} from "@/profile/public/record/ownerActions";
import { ownerToken } from "@/profile/public/record/ownerClient";

type Source = YourProject["project"]["sources"][number];

/**
 * Waiting with nothing read from it yet: an outside page before its code
 * shows. A repository waits on being shown as theirs too, but is read
 * meanwhile, so its project has a source that says something.
 */
export function waitsUnread(source: Pick<Source, "confirm" | "kind">): boolean {
  return Boolean(source.confirm) && source.kind !== "repo";
}

/** Every waiting source of a project, one under another; nothing when none waits. */
export function WaitingSources({
  projectId,
  sources,
  onChecked,
  onRemove,
}: {
  projectId: string;
  sources: readonly Source[];
  onChecked: (confirmed: boolean) => void;
  onRemove?: (source: Source) => void;
}) {
  const waiting = sources.filter((source) => source.confirm);
  if (waiting.length === 0) {
    return null;
  }
  return (
    <ul className={styles["list"]} aria-label="Waiting to be confirmed">
      {waiting.map((source) => (
        <WaitingSource
          key={`${source.kind}:${source.url ?? source.label}`}
          projectId={projectId}
          source={source}
          onChecked={onChecked}
          onRemove={onRemove ? () => onRemove(source) : undefined}
        />
      ))}
    </ul>
  );
}

/**
 * A channel, package, store, events page or campaign pasted but not
 * confirmed: the code to put on its own page, and Check again, in place.
 * Nothing is read from it, and it holds no address, until the code shows.
 * A repository is the exception: it is read for its own people while it
 * waits, and counts for anyone else once it is shown to be theirs.
 */
function WaitingSource({
  projectId,
  source,
  onChecked,
  onRemove,
}: {
  projectId: string;
  source: Source;
  /** After a check confirmed it (true) or took it off: the page reads itself again. */
  onChecked: (confirmed: boolean) => void;
  onRemove?: () => void;
}) {
  const [checking, setChecking] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [missed, setMissed] = useState(false);
  const ask = source.confirm;
  if (!ask) {
    return null;
  }

  const repo = source.kind === "repo";
  // A repository added as owner/name has no address of its own; its label is one.
  const address = source.url ?? (repo ? source.label : null);

  const check = async () => {
    if (!address) {
      return;
    }
    setChecking(true);
    try {
      const result = await attachToProject(
        await ownerToken(),
        projectId,
        address,
      ).catch(() => ({ ok: false as const, error: "Couldn’t check it." }));
      if (!result.ok) {
        setNote(result.error);
        if (/first/u.test(result.error)) {
          onChecked(false);
        }
        return;
      }
      if (result.value.confirm) {
        // Still waiting: a problem reading the page says itself; otherwise
        // the code simply isn't there yet.
        const missing = result.value.line?.startsWith("Not confirmed yet");
        setNote(missing ? null : result.value.line);
        setMissed(Boolean(missing));
        return;
      }
      say({
        look: "toast",
        tone: "done",
        text: result.value.line ?? `${source.label} confirmed and read.`,
        irreversible: true,
      });
      onChecked(true);
    } finally {
      setChecking(false);
    }
  };

  const copy = () =>
    void navigator.clipboard.writeText(ask.code).then(
      () =>
        say({ look: "toast", text: `${ask.code} copied`, irreversible: true }),
      () => failed("Select the code and copy it instead"),
    );

  return (
    <li className={styles["waiting"]}>
      <div className={styles["head"]}>
        <span className={styles["label"]}>{source.label}</span>
        <StatusWord status={ask.taken ? "failed" : "building"}>
          {ask.taken ? "Taken" : "Not confirmed"}
        </StatusWord>
      </div>
      {ask.taken ? (
        <p className={styles["ask"]}>
          Someone confirmed this {ask.service} address on their own project
          first, so nothing from it counts here.
        </p>
      ) : (
        <p className={styles["ask"]} aria-live="polite">
          {note ?? (
            <>
              {missed ? "Not there yet. " : null}To show it’s yours, add{" "}
              <code className={styles["code"]}>{ask.code}</code> to {ask.place}{" "}
              on {ask.service}
              {repo
                ? ", or sign in with the GitHub account it sits under. It’s read for you now; it counts on your public page and for your team once it’s yours."
                : ". Nothing is read until it’s there."}
            </>
          )}
        </p>
      )}
      <div className={styles["moves"]}>
        {ask.taken ? null : (
          <>
            <Button
              variant="secondary"
              size="xs"
              status={checking ? "pending" : "idle"}
              working="Checking"
              onClick={() => void check()}
            >
              Check again
            </Button>
            <Button variant="ghost" size="xs" onClick={copy}>
              Copy code
            </Button>
          </>
        )}
        {onRemove ? (
          <Button variant="ghost" size="xs" onClick={onRemove}>
            Remove
          </Button>
        ) : null}
      </div>
    </li>
  );
}
