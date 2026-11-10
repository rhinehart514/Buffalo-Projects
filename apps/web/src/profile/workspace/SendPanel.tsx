"use client";

import { useState } from "react";

import styles from "./Instrument.module.css";
import { Icon, Key, Move } from "./parts";
import type { ProjectRow } from "./tableModel";
import type { ProfileActions } from "./useProfile";

const LOGIN = /^@([a-z\d](?:[a-z\d-]{0,37}[a-z\d])?)$/i;

/**
 * Send one or more projects to one person: who, a line from you, and the link
 * to hand them. Nothing is sent by Buffalo Projects; the person passes the
 * link on themselves, and sees when it is opened.
 */
export function SendPanel({
  rows,
  actions,
  onClose,
}: {
  rows: readonly ProjectRow[];
  actions: ProfileActions;
  onClose: () => void;
}) {
  const [to, setTo] = useState("");
  const [note, setNote] = useState("");
  const [links, setLinks] = useState<readonly string[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [copied, setCopied] = useState(false);
  const names = rows.map((row) => row.name).join(", ");

  async function send() {
    setBusy(true);
    setFailed(false);
    // "@login" names someone by their GitHub login, which is where a face comes from.
    const login = LOGIN.exec(to.trim())?.[1];
    try {
      const made: string[] = [];
      for (const row of rows) {
        made.push(
          await actions.send({
            row,
            to: login ?? to.trim(),
            github: login,
            note: note.trim(),
          }),
        );
      }
      setLinks(made);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  if (links) {
    const text = links.join("\n");
    return (
      <div className={styles["panel"]} role="dialog" aria-label="Link to send">
        <p className={styles["lead"]}>
          Hand {to.trim()} {links.length > 1 ? "these links" : "this link"}.
          They need no account, and you’ll see when they open it.
        </p>
        <span className={styles["well"]}>
          <textarea
            readOnly
            rows={links.length}
            value={text}
            aria-label="Link to send"
            className={styles["linkField"]}
            onFocus={(event) => event.currentTarget.select()}
          />
        </span>
        <div className={styles["actions"]}>
          <Move
            hint="c"
            onClick={() => {
              void navigator.clipboard.writeText(text).then(
                () => setCopied(true),
                () => setCopied(false),
              );
            }}
          >
            {copied ? "Copied" : links.length > 1 ? "Copy links" : "Copy link"}
          </Move>
          <button type="button" className={styles["quiet"]} onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    );
  }

  return (
    <form
      className={styles["panel"]}
      role="dialog"
      aria-label={`Send ${names}`}
      onSubmit={(event) => {
        event.preventDefault();
        void send();
      }}
    >
      <label className={styles["well"]}>
        <span className={styles["mono"]}>send {names.toLowerCase()} to</span>
        <input
          required
          maxLength={160}
          autoComplete="off"
          placeholder="Their name, or @their-github"
          value={to}
          onChange={(event) => setTo(event.target.value)}
        />
      </label>
      <label className={styles["well"]}>
        <span className={styles["mono"]}>a line from you</span>
        <input
          maxLength={600}
          autoComplete="off"
          placeholder="Optional"
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />
      </label>
      <p className={styles["note"]}>
        <Icon name="eyeOff" size={12} />
        They see this project and what stands behind it, nothing else of yours.
      </p>
      <div className={styles["actions"]}>
        <Move
          type="submit"
          hint="↵"
          working={busy ? "Making the link" : undefined}
          disabled={!to.trim()}
        >
          Get the link
        </Move>
        <button type="button" className={styles["quiet"]} onClick={onClose}>
          Close
          <Key>esc</Key>
        </button>
        {failed ? (
          <span className={styles["mono"]} role="alert">
            that didn’t go through
          </span>
        ) : null}
      </div>
    </form>
  );
}
