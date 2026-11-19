"use client";

import { useRef, useState, type FormEvent, type RefObject } from "react";

import add from "./AddProject.module.css";
import { Line } from "./OfferingComposer";
import type { ProfileActions } from "./useProfile";

import { say } from "@/components/patterns/Say/say";
import { Sheet, sheet } from "@/components/patterns/Sheet";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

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

/** Rename a project: its name and one line, on a sheet over its page. */
export function RenameSheet({
  projectId,
  name,
  line,
  actions,
  title = "Rename",
  lead,
  onDone,
}: {
  projectId: string;
  name: string;
  line: string | null;
  actions: Pick<ProfileActions, "rename">;
  title?: string;
  /** One sentence above the fields, saying why they're asked. */
  lead?: string;
  onDone: () => void;
}) {
  const field = useRef<HTMLInputElement>(null);
  return (
    <Sheet title={title} initialFocus={field} onClose={onDone}>
      <NamingForm
        projectId={projectId}
        name={name}
        line={line}
        actions={actions}
        lead={lead}
        nameField={field}
        onDone={onDone}
      />
    </Sheet>
  );
}

/**
 * The form inside a naming sheet, for a sheet that is already open (adding a
 * project whose page wouldn't show itself folds this into its own sheet).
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
