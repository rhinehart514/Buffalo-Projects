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
  note: "Everyone on it sees this, agents too.",
  decision: "Settled. Agents follow it.",
  question: "Waits for a person.",
  task: "Anyone, person or agent, can take it.",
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
  compact = false,
}: {
  projectId: string;
  resolves?: { readonly id: string; readonly title: string };
  onDone: () => void;
  initialKind?: Kind;
  autoFocus?: boolean;
  /** One quiet line until someone starts writing. */
  compact?: boolean;
}) {
  const [kind, setKind] = useState<Kind>(resolves ? "decision" : initialKind);
  const [text, setText] = useState("");
  const [working, setWorking] = useState(false);
  const [clientId, setClientId] = useState(newClientId);
  const [engaged, setEngaged] = useState(false);
  const quiet = compact && !engaged && !text;
  const label = useId();
  // Until someone picks a kind, a first line ending in "?" is a question.
  const [picked, setPicked] = useState(false);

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
      // The answer keeps its question, so a decision reads on its own later.
      input.body = [`Answers: ${resolves.title}`, input.body]
        .filter(Boolean)
        .join("\n")
        .slice(0, 4000);
    }
    setWorking(true);
    try {
      await recordClient.record(projectId, [input]);
      setText("");
      setPicked(false);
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
      data-quiet={quiet ? "" : undefined}
      onSubmit={(event) => void submit(event)}
      aria-labelledby={label}
    >
      <span id={label} hidden>
        {resolves ? `Answer: ${resolves.title}` : "Write on this project"}
      </span>
      {resolves || quiet ? null : (
        <SegmentedControl
          label="What you are writing"
          options={KINDS}
          value={kind}
          onValueChange={(next) => {
            setPicked(true);
            setKind(next);
          }}
        />
      )}
      <Textarea
        aria-label={
          resolves ? `Answer: ${resolves.title}` : "Write on this project"
        }
        value={text}
        data-composer=""
        onChange={(event) => {
          const next = event.target.value;
          setText(next);
          if (!picked && !resolves) {
            const asks = next.split("\n")[0]?.trim().endsWith("?") ?? false;
            setKind((current) =>
              asks
                ? "question"
                : current === "question"
                  ? initialKind
                  : current,
            );
          }
        }}
        placeholder={
          resolves
            ? "Your answer"
            : quiet
              ? "Write an update, decision, question or task"
              : "Headline, then detail on the next lines"
        }
        rows={quiet ? 1 : 3}
        autoFocus={autoFocus}
        onFocus={() => setEngaged(true)}
        onBlur={(event) => {
          // Moving to the kind or the button keeps it open.
          if (!event.currentTarget.form?.contains(event.relatedTarget)) {
            setEngaged(false);
          }
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
            void submit(event);
          }
        }}
      />
      {quiet ? null : (
        <div className={styles["composerFoot"]}>
          <p className={styles["hint"]}>
            {resolves ? "Answers and closes it." : HINT[kind]}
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
      )}
    </form>
  );
}
