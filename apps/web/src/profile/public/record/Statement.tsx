"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";

import styles from "./Record.module.css";
import { whenWords, type Reach, type StatementModel } from "./recordView";

import { DetailHead } from "@/components/patterns/Detail";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Tag } from "@/components/ui/Tag";
import { Textarea } from "@/components/ui/Textarea";
import { Globe, Lock } from "@/icons";
import { cn } from "@/lib/utils";

/**
 * The five states one fact can be in. Draft and public are the owner's (the
 * visibility word says which); editing is the owner changing it; source is
 * something a machine read, which only its source can change; visitor is
 * everyone else, with no word and nothing to press.
 */
export type StatementState =
  | "draft"
  | "editing"
  | "public"
  | "source"
  | "visitor";

export function statementState(
  statement: Pick<StatementModel, "reach" | "signer">,
  editing: boolean,
): StatementState {
  if (editing) {
    return "editing";
  }
  if (!statement.reach) {
    return "visitor";
  }
  if (statement.signer.verb === "Reported by") {
    return "source";
  }
  return statement.reach === "Public" || statement.reach === "Shown"
    ? "public"
    : "draft";
}

/** An editor drawn in place of the text while the owner changes it. */
export interface StatementEdit {
  /** What is being changed, for the button's name: "your one-liner". */
  readonly label: string;
  readonly render: (done: () => void) => ReactNode;
}

const REACH_MEANS: Record<Reach, string> = {
  "Only you": "only you can see it",
  Public: "it's on your public page",
  Shown: "it's shown on your public page",
  Hidden: "it's hidden from your public page",
};

/** The visibility word, small beside what it is about. A toggle when the
 * owner can change it, else a label. */
export function ReachWord({
  reach,
  about,
  onToggle,
}: {
  reach: Reach;
  /** What it is about, for the accessible name: "What you're after". */
  about: string;
  onToggle?: (() => void) | undefined;
}) {
  const open = reach === "Public" || reach === "Shown";
  const glyph = open ? (
    <Globe aria-hidden="true" size={12} />
  ) : (
    <Lock aria-hidden="true" size={12} />
  );
  if (!onToggle) {
    return (
      <Tag
        tone="muted"
        className={styles["pill"]}
        aria-label={`${about}: ${REACH_MEANS[reach]}`}
      >
        {glyph}
        {reach}
      </Tag>
    );
  }
  return (
    <Button
      type="button"
      variant="secondary"
      size="sm"
      className={styles["pill"]}
      aria-label={`${about}: ${REACH_MEANS[reach]}. ${open ? "Take it off your page" : "Put it on your page"}`}
      onClick={onToggle}
    >
      {glyph}
      {reach}
    </Button>
  );
}

function SignerLine({
  statement,
  nowMs,
  editing,
  id,
}: {
  statement: StatementModel;
  nowMs: number;
  editing: boolean;
  id: string;
}) {
  const when = editing ? "editing" : whenWords(statement.signer.at, nowMs);
  return (
    <p className={styles["signer"]} id={id}>
      {statement.signer.verb} <b>{statement.signer.who}</b>
      {when ? `, ${when}` : null}
    </p>
  );
}

/**
 * One fact with who stands behind it. The owner presses the text to change
 * it and the visibility word to change who sees it; a visitor reads plain
 * text. Esc leaves an edit without saving, and focus comes back to the text.
 */
export function Statement({
  statement,
  nowMs,
  about,
  lead = false,
  prompt = false,
  plateReach = false,
  leading,
  edit,
  onReach,
}: {
  statement: StatementModel;
  nowMs: number;
  /** What it is about, for the visibility word's name. */
  about?: string;
  /** The one-liner under a name: larger, no ground of its own, and no
   * signer or visibility word: it is plainly theirs, and the page says once
   * who can read it. */
  lead?: boolean;
  /** Nothing said yet: the text asks for it, and no one stands behind it. */
  prompt?: boolean;
  /** Its plate says who it reaches once for every line, so this line doesn't. */
  plateReach?: boolean;
  leading?: ReactNode;
  edit?: StatementEdit | undefined;
  onReach?: (() => void) | undefined;
}) {
  const [editing, setEditing] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  const wasEditing = useRef(false);
  const signerId = useId();
  const state = prompt
    ? editing
      ? "editing"
      : "draft"
    : statementState(statement, editing);

  // Back to the text that opened the edit, so the keyboard keeps its place.
  useEffect(() => {
    if (wasEditing.current && !editing) {
      opener.current?.focus();
    }
    wasEditing.current = editing;
  }, [editing]);

  const done = () => setEditing(false);
  const canEdit = Boolean(edit) && state !== "visitor" && state !== "source";

  let text: ReactNode;
  if (editing && edit) {
    text = edit.render(done);
  } else if (canEdit && edit) {
    text = (
      <Button
        ref={opener}
        variant="surface"
        className={cn(styles["text"], styles["editText"])}
        aria-describedby={prompt ? undefined : signerId}
        onClick={() => setEditing(true)}
      >
        {prompt ? null : (
          <span className={styles["srOnly"]}>Edit {edit.label}: </span>
        )}
        {statement.text}
      </Button>
    );
  } else if (statement.href) {
    const outside = /^https?:/u.test(statement.href);
    text = (
      <a
        className={styles["text"]}
        href={statement.href}
        {...(outside ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      >
        {statement.text}
      </a>
    );
  } else {
    text = <p className={styles["text"]}>{statement.text}</p>;
  }

  return (
    <div
      className={styles["statement"]}
      data-state={state}
      data-lead={lead ? "" : undefined}
      data-prompt={prompt ? "" : undefined}
      data-leading={leading ? "" : undefined}
    >
      {leading}
      <div className={styles["body"]}>
        {text}
        {(prompt || lead) && !editing ? null : (
          <SignerLine
            statement={statement}
            nowMs={nowMs}
            editing={editing}
            id={signerId}
          />
        )}
      </div>
      {statement.reach && !prompt && !plateReach && !lead ? (
        <ReachWord
          reach={statement.reach}
          about={about ?? statement.text}
          onToggle={onReach}
        />
      ) : null}
    </div>
  );
}

/** Save and Cancel for an editor, and what went wrong if saving did. */
function EditorMoves({
  busy,
  problem,
  onCancel,
}: {
  busy: boolean;
  problem: string | null;
  onCancel: () => void;
}) {
  return (
    <>
      {problem ? (
        <p className={styles["editorError"]} role="alert">
          {problem}
        </p>
      ) : null}
      <div className={styles["editorRow"]}>
        <Button
          type="submit"
          variant="secondary"
          size="sm"
          status={busy ? "pending" : undefined}
        >
          Save
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </>
  );
}

/** Run a save, keeping the editor open with the reason when it fails. */
export function useSave(onDone: () => void) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  async function run(save: () => Promise<void>) {
    setBusy(true);
    setProblem(null);
    try {
      await save();
      onDone();
    } catch (failure) {
      setProblem(
        failure instanceof Error && failure.message
          ? failure.message
          : "That didn't save. Try again.",
      );
      setBusy(false);
    }
  }
  return { busy, problem, run };
}

/** Esc leaves an open editor without saving. */
function useEscape(onCancel: () => void) {
  const cancel = useRef(onCancel);
  cancel.current = onCancel;
  useEffect(() => {
    function onKey(event: globalThis.KeyboardEvent) {
      if (event.key === "Escape" && !event.defaultPrevented) {
        event.preventDefault();
        cancel.current();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}

/** One line or a few, typed in place. Enter saves one line; Cmd+Enter a few. */
export function TextEditor({
  label,
  value,
  multiline = false,
  maxLength,
  required = false,
  hint,
  onSave,
  onDone,
}: {
  label: string;
  value: string;
  multiline?: boolean;
  maxLength: number;
  required?: boolean;
  hint?: string;
  onSave: (value: string) => Promise<void>;
  onDone: () => void;
}) {
  const [draft, setDraft] = useState(value);
  const { busy, problem, run } = useSave(onDone);
  const [missing, setMissing] = useState(false);
  const fieldId = useId();
  const hintId = useId();
  useEscape(onDone);

  function submit(event?: FormEvent) {
    event?.preventDefault();
    const next = draft.trim();
    if (required && !next) {
      setMissing(true);
      return;
    }
    if (next === value.trim()) {
      onDone();
      return;
    }
    void run(() => onSave(next));
  }

  return (
    <form className={styles["editor"]} onSubmit={submit}>
      <label className={styles["editorLabel"]} htmlFor={fieldId}>
        {label}
      </label>
      {multiline ? (
        <Textarea
          id={fieldId}
          className={styles["editorField"]}
          value={draft}
          maxLength={maxLength}
          autoFocus
          aria-describedby={hint ? hintId : undefined}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
              submit();
            }
          }}
        />
      ) : (
        <Input
          id={fieldId}
          className={styles["editorField"]}
          value={draft}
          maxLength={maxLength}
          autoFocus
          aria-describedby={hint ? hintId : undefined}
          onChange={(event) => setDraft(event.target.value)}
        />
      )}
      {hint ? (
        <p className={styles["editorHint"]} id={hintId}>
          {hint}
        </p>
      ) : null}
      {missing ? (
        <p className={styles["editorError"]} role="alert">
          {label} can&rsquo;t be empty.
        </p>
      ) : null}
      <EditorMoves busy={busy} problem={problem} onCancel={onDone} />
    </form>
  );
}

/**
 * The head of a person's page: their name as the record's title and their
 * one-liner under it. The owner presses either to change it where it is; the
 * editor opens under the title, so the title stays a heading.
 */
export function RecordHead({
  name,
  oneLiner,
  nowMs,
  edit,
}: {
  name: string;
  /** Null when there is nothing to say yet and the reader cannot add it. */
  oneLiner: StatementModel | null;
  nowMs: number;
  edit?:
    | {
        saveName: (value: string) => Promise<void>;
        oneLiner: StatementEdit;
      }
    | undefined;
}) {
  const [editing, setEditing] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  const wasEditing = useRef(false);
  useEffect(() => {
    if (wasEditing.current && !editing) {
      opener.current?.focus();
    }
    wasEditing.current = editing;
  }, [editing]);

  const title =
    edit && !editing ? (
      <Button
        ref={opener}
        variant="surface"
        className={styles["editName"]}
        onClick={() => setEditing(true)}
      >
        <span className={styles["srOnly"]}>Edit your name: </span>
        {name}
      </Button>
    ) : (
      name
    );
  const said =
    oneLiner ??
    (edit
      ? {
          id: "one-liner",
          text: "Add one line about what you make or are working toward",
          signer: { verb: "Said by", who: "you", at: null },
        }
      : null);
  return (
    <DetailHead title={title}>
      {edit && editing ? (
        <div className={styles["statement"]} data-state="editing">
          <TextEditor
            label="Your name"
            value={name}
            maxLength={100}
            required
            onSave={edit.saveName}
            onDone={() => setEditing(false)}
          />
        </div>
      ) : null}
      {said ? (
        <Statement
          statement={said}
          nowMs={nowMs}
          about="Your one-liner"
          lead
          prompt={oneLiner === null}
          edit={edit?.oneLiner}
        />
      ) : null}
    </DetailHead>
  );
}

/** A part of the owner's page that says nothing yet. */
export interface EmptyPart {
  readonly key: string;
  /** What the button adds: "What you're after". */
  readonly label: string;
  readonly edit: StatementEdit;
}

/**
 * The owner's empty parts as one quiet line of ways to add them, instead of a
 * heading over a prompt for each. Pressing one opens its editor under the
 * line; saving it turns it into its own section.
 */
export function AddParts({ parts }: { parts: readonly EmptyPart[] }) {
  const [open, setOpen] = useState<string | null>(null);
  const opened = parts.find((part) => part.key === open);
  if (parts.length === 0) {
    return null;
  }
  return (
    <div className={styles["addParts"]}>
      <p className={styles["addLine"]}>
        <span>Add to your page:</span>
        {parts.map((part) => (
          <Button
            key={part.key}
            type="button"
            variant="link"
            size="sm"
            aria-expanded={open === part.key}
            onClick={() => setOpen(open === part.key ? null : part.key)}
          >
            {part.label}
          </Button>
        ))}
      </p>
      {opened ? (
        <div className={styles["statement"]} data-state="editing">
          {opened.edit.render(() => setOpen(null))}
        </div>
      ) : null}
    </div>
  );
}

export { EditorMoves, useEscape };
