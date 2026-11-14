"use client";

import { m } from "motion/react";
import { useEffect, useRef, useState } from "react";

import chrome from "./chrome/Chrome.module.css";
import styles from "./Instrument.module.css";
import { Face, FLOAT, Icon, Move, useReturnFocus, useSay } from "./parts";
import type { PersonRef, ProjectRow } from "./tableModel";
import type { ProfileActions } from "./useProfile";

const LOGIN = /^@([a-z\d](?:[a-z\d-]{0,37}[a-z\d])?)$/i;
const KNOWN_SHOWN = 5;

/**
 * Send one or more projects to one person. People you already have something
 * with are one press away. The link is on the clipboard the moment it is
 * made: Buffalo Projects sends nothing itself, so the next thing the person
 * does is paste it wherever they already talk to them.
 */
export function SendPanel({
  rows,
  known,
  actions,
  to: sendTo = "",
  onClose,
}: {
  rows: readonly ProjectRow[];
  /** Who it goes to, when that is already known. */
  to?: string | undefined;
  /** People the sender already has something with. */
  known: readonly PersonRef[];
  actions: ProfileActions;
  onClose: () => void;
}) {
  const say = useSay();
  const panel = useRef<HTMLDivElement>(null);
  useReturnFocus(panel);
  const field = useRef<HTMLInputElement>(null);
  const [to, setTo] = useState(sendTo);
  const [note, setNote] = useState("");
  const [links, setLinks] = useState<readonly string[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [copied, setCopied] = useState(false);
  const names = rows.map((row) => row.name).join(", ");
  // Someone who already has every one of these needs no second link.
  const has = new Set(
    rows.length === 1
      ? (rows[0]?.people.map((person) => person.name) ?? [])
      : [],
  );
  // Sending lets a private project out as far as "link only"; say so first.
  const opens = rows.filter((row) => row.sharing.level === "private").length;
  const offer = known
    .filter((person) => !person.anyone && !has.has(person.name))
    .slice(0, KNOWN_SHOWN);

  useEffect(() => {
    field.current?.focus();
  }, []);

  // Keep the panel in the viewport: it opens below its move, flips above when
  // that is where the room is, and otherwise scrolls into view.
  useEffect(() => {
    const el = panel.current;
    if (!el) {
      return;
    }
    delete el.dataset["flip"];
    // Its real size, not the scale it is mid-arrival at.
    const box = {
      top: el.getBoundingClientRect().top,
      height: el.offsetHeight,
      bottom: el.getBoundingClientRect().top + el.offsetHeight,
    };
    el.style.scrollMarginBottom = "24px";
    if (box.bottom <= window.innerHeight - 16) {
      return;
    }
    // Under its move is where the eye expects it: scroll the page to make
    // room when it can, and flip above only when the page cannot move.
    const short = box.bottom - (window.innerHeight - 16);
    const room =
      document.documentElement.scrollHeight -
      window.innerHeight -
      window.scrollY;
    const host = el.offsetParent?.getBoundingClientRect();
    if (room >= short) {
      el.scrollIntoView({ block: "nearest", behavior: "smooth" });
    } else if (host && host.top - 24 >= box.height) {
      el.dataset["flip"] = "true";
    } else {
      el.scrollIntoView({ block: "nearest" });
    }
  }, [links, failed]);

  async function send(name = to) {
    setBusy(true);
    setFailed(false);
    // "@login" still names someone by their GitHub login (where a face comes
    // from), but nobody is asked for one: a name is enough.
    const login = LOGIN.exec(name.trim())?.[1];
    try {
      const sent = await Promise.all(
        rows.map((row) =>
          actions.send({
            row,
            to: login ?? name.trim(),
            github: login,
            note: note.trim(),
          }),
        ),
      );
      const made = sent.map((one) => one.url);
      setLinks(made);
      // The link is live the moment it exists. The server can withdraw it,
      // so Undo is real: it stops opening and the project goes back to the
      // level it was at. Nothing was emailed, so nothing else is out there.
      const undo = () => {
        setLinks(null);
        setCopied(false);
        Promise.all(sent.map((one) => one.undo())).catch(() => {
          say({
            text: "Couldn’t take the link back. It still opens.",
            keep: true,
          });
        });
      };
      await navigator.clipboard.writeText(made.join("\n")).then(
        () => {
          setCopied(true);
          say({
            text: `Link for ${name.trim()} copied. Undo stops it opening.`,
            undo,
          });
        },
        () => {
          setCopied(false);
          say({
            text: `Link for ${name.trim()} made. Undo stops it opening.`,
            undo,
          });
        },
      );
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  if (links) {
    const text = links.join("\n");
    return (
      <m.div
        ref={panel}
        className={styles["panel"]}
        role="dialog"
        aria-label="Link to send"
        {...FLOAT}
      >
        <p className={styles["lead"]}>
          {copied ? "The link is copied. " : ""}
          Paste it to {to.trim()} wherever you talk. They need no account, and
          you’ll see here when they open it.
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
          <Move hint="↵" onClick={onClose}>
            Done
          </Move>
          <button
            type="button"
            className={styles["quiet"]}
            onClick={() => {
              void navigator.clipboard.writeText(text).then(
                () => setCopied(true),
                () => setCopied(false),
              );
            }}
          >
            <Icon name="link" />
            Copy again
          </button>
        </div>
      </m.div>
    );
  }

  return (
    <m.div
      ref={panel}
      className={styles["panel"]}
      role="dialog"
      aria-label={`Send ${names}`}
      {...FLOAT}
    >
      <form
        className={styles["formContents"]}
        onSubmit={(event) => {
          event.preventDefault();
          void send();
        }}
      >
        <p className={styles["lead"]}>Send {names}</p>
        <label className={styles["well"]}>
          <span className={styles["label"]}>To</span>
          <input
            ref={field}
            required
            maxLength={160}
            autoComplete="off"
            placeholder="Name or @github"
            value={to}
            onChange={(event) => setTo(event.target.value)}
          />
        </label>
        {offer.length > 0 ? (
          <div className={chrome["sentBefore"]}>
            <span className={styles["label"]}>Sent before</span>
            <div className={chrome["sentRow"]}>
              {offer.map((person) => (
                <button
                  key={person.name}
                  type="button"
                  className={styles["chip"]}
                  disabled={busy}
                  // Someone you already know needs no typing: one press makes their link.
                  onClick={() => {
                    setTo(person.name);
                    // Letting a private project out is read and agreed to first.
                    if (opens === 0) {
                      void send(person.name);
                    } else {
                      field.current?.focus();
                    }
                  }}
                >
                  <Face person={person} size={18} />
                  <span className={chrome["chipName"]}>{person.name}</span>
                </button>
              ))}
            </div>
          </div>
        ) : null}
        <label className={styles["well"]}>
          <span className={styles["label"]}>Note</span>
          <input
            maxLength={600}
            autoComplete="off"
            placeholder="A line to go with it (optional)"
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
        </label>
        {opens > 0 ? (
          <p className={styles["note"]} role="note">
            <Icon name="link" size={12} weight="regular" />
            {opens === 1 && rows.length === 1
              ? "Sending makes this link-only: anyone with the link can open it."
              : "Sending makes private ones link-only: anyone with the link can open them."}
          </p>
        ) : null}
        <p className={styles["note"]}>
          <Icon name="eyeOff" size={12} weight="regular" />
          They see this project and what stands behind it, nothing else of
          yours.
        </p>
        <div className={styles["actions"]}>
          <Move
            type="submit"
            hint="↵"
            working={busy ? "Making the link" : undefined}
            disabled={!to.trim()}
          >
            {to.trim()
              ? `Copy ${to.trim().replace(/^@/, "").split(" ")[0]}’s link`
              : "Copy their link"}
          </Move>
          <span className={chrome["end"]}>
            <Move tone="quiet" hint="esc" onClick={onClose}>
              Close
            </Move>
          </span>
          {failed ? (
            <span className={chrome["bad"]} role="alert">
              That didn’t go through. Try again.
            </span>
          ) : null}
        </div>
      </form>
    </m.div>
  );
}
