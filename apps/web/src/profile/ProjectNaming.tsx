"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";

import styles from "./Instrument.module.css";
import { Key, Move, useSay } from "./parts";
import type { ProfileActions } from "./useProfile";

const NAME_MAX = 60;
const LINE_MAX = 140;

/**
 * The owner's own words for a project: its name and one line about it. Used
 * when a page wouldn't show itself (a sign-in or robot wall), and whenever the
 * page's own title isn't what the person calls it.
 */
export function NamingForm({
  projectId,
  name,
  line,
  actions,
  lead,
  onDone,
}: {
  projectId: string;
  name: string;
  line: string | null;
  actions: Pick<ProfileActions, "rename">;
  /** One sentence above the fields, saying why they're asked. */
  lead?: string;
  onDone: () => void;
}) {
  const say = useSay();
  const field = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState(name.slice(0, NAME_MAX));
  const [about, setAbout] = useState((line ?? "").slice(0, LINE_MAX));
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    field.current?.select();
  }, []);

  async function save() {
    setBusy(true);
    setProblem(null);
    try {
      await actions.rename(projectId, {
        title: title.trim(),
        description: about.trim() || undefined,
      });
      say({ text: `It’s ${title.trim()} now.` });
      onDone();
    } catch {
      setProblem("Couldn’t save that. Try again.");
    } finally {
      setBusy(false);
    }
  }

  // Escape keeps it as it was, and goes no further than this form.
  const escape = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape") {
      event.stopPropagation();
      onDone();
    }
  };

  return (
    <form
      className={styles["formContents"]}
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      {lead ? <p className={styles["note"]}>{lead}</p> : null}
      <label className={styles["well"]}>
        <span className={styles["mono"]}>what you call it</span>
        <input
          ref={field}
          required
          maxLength={NAME_MAX}
          autoComplete="off"
          value={title}
          onKeyDown={escape}
          onChange={(event) => setTitle(event.target.value)}
        />
      </label>
      <label className={styles["well"]}>
        <span className={styles["mono"]}>one line about it, if you like</span>
        <input
          maxLength={LINE_MAX}
          autoComplete="off"
          placeholder="Screen printing for Buffalo teams and shops"
          value={about}
          onKeyDown={escape}
          onChange={(event) => setAbout(event.target.value)}
        />
      </label>
      {problem ? (
        <p className={styles["note"]} role="alert" data-tone="bad">
          {problem}
        </p>
      ) : null}
      <div className={styles["actions"]}>
        <Move
          type="submit"
          hint="↵"
          working={busy ? "Saving" : undefined}
          disabled={!title.trim()}
        >
          Save
        </Move>
        <button
          type="button"
          className={styles["quiet"]}
          aria-label="Keep it as it was"
          onClick={onDone}
        >
          <Key>esc</Key>
        </button>
      </div>
    </form>
  );
}
