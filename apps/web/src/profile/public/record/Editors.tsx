"use client";

import { useId, useState, type FormEvent } from "react";

import styles from "./Record.module.css";
import { EditorMoves, useEscape, useSave } from "./Statement";

import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { Toggle } from "@/components/ui/toggle";
import {
  WANT_WORDS,
  wantKindSchema,
  type Terms,
  type WantKind,
} from "@/wants/contracts";

const TERM_FIELDS: readonly {
  readonly key: keyof Terms;
  readonly label: string;
  readonly placeholder: string;
  readonly max: number;
}[] = [
  { key: "rate", label: "Rate", placeholder: "From $65 an hour", max: 80 },
  {
    key: "availability",
    label: "When",
    placeholder: "Open to contract work",
    max: 120,
  },
  {
    key: "location",
    label: "Where",
    placeholder: "Buffalo or remote",
    max: 120,
  },
  {
    key: "notFor",
    label: "Not taking",
    placeholder: "Unpaid work",
    max: 200,
  },
];

/** What they're after, chosen in place: the kinds, then their terms in their words. */
export function WantsEditor({
  kinds,
  terms,
  onSave,
  onDone,
}: {
  kinds: readonly WantKind[];
  terms: Terms;
  onSave: (next: { kinds: WantKind[]; terms: Terms }) => Promise<void>;
  onDone: () => void;
}) {
  const [chosen, setChosen] = useState<WantKind[]>([...kinds]);
  const [draft, setDraft] = useState<Terms>({ ...terms });
  const { busy, problem, run } = useSave(onDone);
  const legendId = useId();
  const idBase = useId();
  useEscape(onDone);

  function submit(event: FormEvent) {
    event.preventDefault();
    const clean: Terms = {};
    for (const field of TERM_FIELDS) {
      const value = draft[field.key]?.trim();
      if (value) {
        clean[field.key] = value;
      }
    }
    void run(() => onSave({ kinds: chosen, terms: clean }));
  }

  return (
    <form className={styles["editor"]} onSubmit={submit}>
      <fieldset className={styles["chips"]} aria-labelledby={legendId}>
        <legend className={styles["editorLabel"]} id={legendId}>
          What you&rsquo;re after, most wanted first
        </legend>
        {wantKindSchema.options.map((kind, index) => (
          <Toggle
            key={kind}
            variant="chip"
            className={styles["chip"]}
            pressed={chosen.includes(kind)}
            autoFocus={index === 0}
            onPressedChange={(pressed) =>
              setChosen((now) =>
                pressed
                  ? [...now.filter((item) => item !== kind), kind]
                  : now.filter((item) => item !== kind),
              )
            }
          >
            {WANT_WORDS[kind].choice}
          </Toggle>
        ))}
      </fieldset>
      <div className={styles["terms"]}>
        {TERM_FIELDS.map((field) => (
          <label key={field.key} htmlFor={`${idBase}-${field.key}`}>
            <span className={styles["editorLabel"]}>{field.label}</span>
            <Input
              id={`${idBase}-${field.key}`}
              className={styles["editorField"]}
              value={draft[field.key] ?? ""}
              placeholder={field.placeholder}
              maxLength={field.max}
              onChange={(event) =>
                setDraft((now) => ({ ...now, [field.key]: event.target.value }))
              }
            />
          </label>
        ))}
      </div>
      <EditorMoves busy={busy} problem={problem} onCancel={onDone} />
    </form>
  );
}

/** Past work as kept lines: paste a resume again, or fix one line. */
export function BackgroundEditor({
  lines,
  onSave,
  onDone,
}: {
  lines: readonly string[];
  onSave: (text: string) => Promise<void>;
  onDone: () => void;
}) {
  const [draft, setDraft] = useState(lines.join("\n"));
  const { busy, problem, run } = useSave(onDone);
  const fieldId = useId();
  const hintId = useId();
  useEscape(onDone);

  function submit(event?: FormEvent) {
    event?.preventDefault();
    void run(() => onSave(draft));
  }

  return (
    <form className={styles["editor"]} onSubmit={submit}>
      <label className={styles["editorLabel"]} htmlFor={fieldId}>
        Your past work, one role or line each
      </label>
      <Textarea
        id={fieldId}
        className={styles["editorField"]}
        value={draft}
        maxLength={20_000}
        autoFocus
        aria-describedby={hintId}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
            submit();
          }
        }}
      />
      <p className={styles["editorHint"]} id={hintId}>
        Paste your resume again or fix a line. Lines with an email, phone
        number, street address or link are dropped before anything is kept.
      </p>
      <EditorMoves busy={busy} problem={problem} onCancel={onDone} />
    </form>
  );
}
