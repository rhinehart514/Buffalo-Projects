"use client";

import { useRef, useState, type FormEvent, type RefObject } from "react";

import add from "./AddProject.module.css";
import { Line } from "./OfferingComposer";
import bold from "./ProjectBold.module.css";
import type { ProfileActions } from "./useProfile";

import { say } from "@/components/patterns/Say/say";
import { sheet } from "@/components/patterns/Sheet";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { cn } from "@/lib/utils";

export const NAME_MAX = 60;
export const LINE_MAX = 140;

/**
 * The owner's own words for a project: what they call it and one line about
 * it. Two sections of a sheet; the sheet around them decides what saving does.
 */
export function NamingFields({
  name,
  line,
  onName,
  onLine,
  problem,
  nameField,
}: {
  name: string;
  line: string;
  onName: (next: string) => void;
  onLine: (next: string) => void;
  /** What is wrong with the name, said under it. */
  problem?: string | null | undefined;
  nameField?: RefObject<HTMLInputElement | null>;
}) {
  return (
    <>
      <Line label="What you call it" problem={problem}>
        <Input
          variant="surface"
          ref={nameField}
          className={sheet["text"]}
          aria-label="What you call it"
          aria-invalid={Boolean(problem)}
          maxLength={NAME_MAX}
          autoComplete="off"
          placeholder="West Side Screen Print"
          value={name}
          onChange={(event) => onName(event.target.value)}
        />
      </Line>
      <Line label="One line about it, if you like">
        <Input
          variant="surface"
          className={sheet["text"]}
          aria-label="One line about it"
          maxLength={LINE_MAX}
          autoComplete="off"
          placeholder="Shirts and totes for local teams"
          value={line}
          onChange={(event) => onLine(event.target.value)}
        />
      </Line>
    </>
  );
}

/**
 * The form inside a naming sheet (adding a project whose page wouldn't show
 * itself folds this into its own sheet).
 */
export function NamingForm({
  projectId,
  name,
  line,
  actions,
  lead,
  nameField,
  cancel = "Cancel",
  promise = "Changes it wherever it shows.",
  onDone,
}: {
  projectId: string;
  name: string;
  line: string | null;
  actions: Pick<ProfileActions, "rename">;
  lead?: string | undefined;
  nameField?: RefObject<HTMLInputElement | null>;
  cancel?: string;
  /** What saving does, said in the foot. */
  promise?: string;
  onDone: () => void;
}) {
  const [title, setTitle] = useState(name.slice(0, NAME_MAX));
  const [about, setAbout] = useState((line ?? "").slice(0, LINE_MAX));
  const [busy, setBusy] = useState(false);
  const [missing, setMissing] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!title.trim()) {
      setMissing(true);
      nameField?.current?.focus();
      return;
    }
    setBusy(true);
    setProblem(null);
    try {
      await actions.rename(projectId, {
        title: title.trim(),
        description: about.trim() || undefined,
      });
      say({ text: `It’s ${title.trim()} now.`, irreversible: true });
      onDone();
    } catch {
      setProblem("Couldn’t save that. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      className={sheet["composer"]}
      noValidate
      onSubmit={(event) => void save(event)}
    >
      <div className={sheet["body"]}>
        {lead ? <p className={add["lead"]}>{lead}</p> : null}
        <NamingFields
          name={title}
          line={about}
          nameField={nameField}
          problem={missing ? "Say what you call it." : null}
          onName={(next) => {
            setTitle(next);
            setMissing(false);
          }}
          onLine={setAbout}
        />
        {problem ? (
          <p role="alert" className={sheet["failed"]}>
            {problem}
          </p>
        ) : null}
      </div>
      <div className={sheet["foot"]}>
        <p className={sheet["promise"]}>{promise}</p>
        <Button variant="move-quiet" disabled={busy} onClick={onDone}>
          {cancel}
        </Button>
        <Button
          variant="move"
          type="submit"
          working={busy ? "Saving" : undefined}
        >
          Save
        </Button>
      </div>
    </form>
  );
}

/**
 * One of the owner's words for a project, edited where it reads: the text is
 * a button, and pressing it turns it into a field. Enter or leaving the field
 * saves, Escape puts it back. The new words show at once and go back, with
 * the reason under them, if the save fails.
 */
export function EditableText({
  as: Tag,
  value,
  label,
  max,
  blank,
  className,
  onSave,
}: {
  /** The element the words read as: the page's name, or the line under it. */
  as: "h1" | "p";
  value: string;
  /** What the control does, said first: "Edit name". */
  label: string;
  max: number;
  /** Shown, quietly, while there are no words yet. Without it the words are required. */
  blank?: string;
  className?: string;
  onSave: (next: string) => Promise<void>;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  // What was just saved, shown until the record reads it back.
  const [pending, setPending] = useState<{ from: string; to: string } | null>(
    null,
  );
  const [problem, setProblem] = useState<string | null>(null);
  const shown = pending && pending.from === value ? pending.to : value;
  // The field closes once: Enter or Escape unmounting it must not save again on blur.
  const open = useRef(false);
  // A key closed it, so focus goes back to the words it edited.
  const refocus = useRef(false);

  function start() {
    open.current = true;
    setDraft(shown.slice(0, max));
    setProblem(null);
    setEditing(true);
  }

  function close(byKey: boolean): boolean {
    if (!open.current) {
      return false;
    }
    open.current = false;
    refocus.current = byKey;
    setEditing(false);
    return true;
  }

  function commit(byKey: boolean) {
    if (!close(byKey)) {
      return;
    }
    const next = draft.trim();
    // Nothing changed, or the words were emptied: it stays as it was.
    if (next === shown || !next) {
      if (!next && !blank) {
        setProblem("It needs a name. It kept the one it had.");
      }
      return;
    }
    setPending({ from: value, to: next });
    setProblem(null);
    onSave(next).catch(() => {
      setPending(null);
      setProblem("Couldn’t save that. It’s back to what it was. Try again.");
    });
  }

  return (
    <>
      <Tag className={className}>
        {editing ? (
          <Input
            variant="surface"
            className={bold["editField"]}
            aria-label={label}
            maxLength={max}
            autoComplete="off"
            autoFocus
            placeholder={blank}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onBlur={() => commit(false)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                commit(true);
              } else if (event.key === "Escape") {
                // Escape is this field's: the page must not also go back.
                event.preventDefault();
                event.stopPropagation();
                close(true);
              }
            }}
          />
        ) : (
          <Button
            ref={(node: HTMLButtonElement | null) => {
              if (node && refocus.current) {
                refocus.current = false;
                node.focus();
              }
            }}
            variant="surface"
            className={cn(bold["edit"], shown ? null : bold["blank"])}
            aria-label={shown ? `${label}: ${shown}` : label}
            onClick={start}
          >
            {shown || blank}
          </Button>
        )}
      </Tag>
      {problem ? (
        <p role="alert" className={bold["editProblem"]}>
          {problem}
        </p>
      ) : null}
    </>
  );
}
