"use client";

import { useRef, useState } from "react";

import bold from "./ProjectBold.module.css";

import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { cn } from "@/lib/utils";

export const NAME_MAX = 60;
export const LINE_MAX = 140;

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
  oneLine = false,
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
  /** One line, cut short with an ellipsis; the whole words stay in its title. */
  oneLine?: boolean;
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
      <Tag className={className} title={oneLine ? shown : undefined}>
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
            className={cn(
              bold["edit"],
              oneLine && bold["editOneLine"],
              shown ? null : bold["blank"],
            )}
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
