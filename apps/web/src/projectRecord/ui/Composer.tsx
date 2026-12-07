"use client";

import type { EventInput } from "@buffalo/schema";
import { useId, useState, type FormEvent } from "react";

import styles from "./Record.module.css";
import { newClientId, recordClient } from "./recordClient";

import { say } from "@/components/patterns/Say/say";
import { Button } from "@/components/ui/Button";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { Textarea } from "@/components/ui/Textarea";

type Kind = "note" | "decision" | "question" | "task";

const KINDS: readonly { value: Kind; label: string }[] = [
  { value: "note", label: "Update" },
  { value: "decision", label: "Decision" },
  { value: "question", label: "Question" },
  { value: "task", label: "Task" },
];

const HINT: Readonly<Record<Kind, string>> = {
  note: "What changed. Everyone on the project and their agents read it.",
  decision: "What was settled and why, so nobody asks again.",
  question:
    "Something only a person can answer. It waits in Today until someone does.",
  task: "Work anyone, person or agent, can pick up.",
};

/**
 * One box for everything a person writes on a project. Given `resolves`, it
 * answers that open item instead: the answer is recorded and the item closes.
 */
export function Composer({
  projectId,
  resolves,
  onDone,
  initialKind = "note",
  autoFocus = false,
}: {
  projectId: string;
  resolves?: { readonly id: string; readonly title: string };
  onDone: () => void;
  initialKind?: Kind;
  autoFocus?: boolean;
}) {
  const [kind, setKind] = useState<Kind>(resolves ? "decision" : initialKind);
  const [text, setText] = useState("");
  const [working, setWorking] = useState(false);
  const [clientId, setClientId] = useState(newClientId);
  const label = useId();

  async function submit(event: FormEvent) {
    event.preventDefault();
    const words = text.trim();
    if (!words || working) {
      return;
    }
    const [first = words, ...rest] = words.split("\n");
    const overflow = first.length > 280 ? first.slice(280) : "";
    const detail =
      `${overflow}${overflow && rest.length ? "\n" : ""}${rest.join("\n")}`.trim();
    const input: EventInput = {
      clientId,
      kind: resolves ? "decision" : kind,
      title: first.slice(0, 280),
    };
    if (detail) {
      input.body = detail.slice(0, 4000);
    }
    if (resolves) {
      input.resolves = resolves.id;
    }
    setWorking(true);
    try {
      await recordClient.record(projectId, [input]);
      setText("");
      setClientId(newClientId());
      say({
        text: resolves
          ? "Answered"
          : `${KINDS.find((k) => k.value === kind)?.label ?? "Update"} recorded`,
        irreversible: true,
      });
      onDone();
    } catch (error) {
      // The same clientId is kept, so pressing again can never record it twice.
      say({
        text: error instanceof Error ? error.message : "Couldn’t record that.",
        look: "toast",
        tone: "failed",
        keep: true,
        irreversible: true,
      });
    } finally {
      setWorking(false);
    }
  }

  return (
    <form
      className={styles["composer"]}
      onSubmit={(event) => void submit(event)}
      aria-labelledby={label}
    >
      <span id={label} hidden>
        {resolves ? `Answer: ${resolves.title}` : "Write on this project"}
      </span>
      {resolves ? null : (
        <SegmentedControl
          label="What you are writing"
          options={KINDS}
          value={kind}
          onValueChange={setKind}
        />
      )}
      <Textarea
        aria-label={
          resolves ? `Answer: ${resolves.title}` : "Write on this project"
        }
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder={
          resolves
            ? "Your answer. The first line is what everyone sees."
            : "First line is the headline. Anything after it is the detail."
        }
        rows={3}
        autoFocus={autoFocus}
        onKeyDown={(event) => {
          if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
            void submit(event);
          }
        }}
      />
      <div className={styles["composerFoot"]}>
        <p className={styles["hint"]}>
          {resolves
            ? "Recorded as a decision; the question closes."
            : HINT[kind]}{" "}
          Private to the project.
        </p>
        <Button
          type="submit"
          size="sm"
          status={working ? "pending" : "idle"}
          working="Saving"
          hint="⌘↵"
          disabled={!text.trim()}
        >
          {resolves ? "Answer" : "Record"}
        </Button>
      </div>
    </form>
  );
}
