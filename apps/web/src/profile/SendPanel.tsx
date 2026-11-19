"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";

import { Line } from "./OfferingComposer";
import local from "./SendPanel.module.css";
import { afterSend, copyLabel, sendTerms } from "./sharedProjectWords";
import type { PersonRef, ProjectRow } from "./tableModel";
import type { ProfileActions } from "./useProfile";

import { say } from "@/components/patterns/Say/say";
import { Sheet, sheet } from "@/components/patterns/Sheet";
import { Button } from "@/components/ui/Button";
import { Face } from "@/components/ui/Face";
import { Icon } from "@/components/ui/Icon";
import { Input } from "@/components/ui/Input";

const LOGIN = /^@([a-z\d](?:[a-z\d-]{0,37}[a-z\d])?)$/i;
const KNOWN_SHOWN = 5;

/**
 * Send one or more projects to one person, on a sheet over the page: who it
 * is for (people you already have something with are one press away), an
 * optional note, then the one move that makes their link and copies it.
 * Buffalo Projects sends nothing itself, so the sheet then shows the link,
 * to copy again, and says what happens when they open it.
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
  const field = useRef<HTMLInputElement>(null);
  const linkField = useRef<HTMLInputElement>(null);
  const [to, setTo] = useState(sendTo);
  const [note, setNote] = useState("");
  const [sent, setSent] = useState<{
    to: string;
    links: readonly string[];
    undo: () => void;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [missing, setMissing] = useState(false);
  const [copied, setCopied] = useState(false);
  const one = rows.length === 1 ? rows[0] : undefined;
  // Someone who already has every one of these needs no second link.
  const has = new Set(one?.people.map((person) => person.name) ?? []);
  // Sending lets a private project out as far as "link only"; say so first.
  const opens = rows.filter((row) => row.sharing.level === "private").length;
  const offer = known
    .filter((person) => !person.anyone && !has.has(person.name))
    .slice(0, KNOWN_SHOWN);
  const what = one ? one.name : `${rows.length} projects`;

  // The sheet turns from the form into the link: the move that was pressed
  // is gone, so the cursor goes to the link, selected, ready to copy.
  useEffect(() => {
    if (sent) {
      linkField.current?.focus();
    }
  }, [sent]);

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = to.trim();
    if (!name) {
      setMissing(true);
      field.current?.focus();
      return;
    }
    setBusy(true);
    setFailed(false);
    // "@login" still names someone by their GitHub login (where a face comes
    // from), but nobody is asked for one: a name is enough.
    const login = LOGIN.exec(name)?.[1];
    try {
      const made = await Promise.all(
        rows.map((row) =>
          actions.send({
            row,
            to: login ?? name,
            github: login,
            note: note.trim(),
          }),
        ),
      );
      const links = made.map((link) => link.url);
      // The link is live the moment it exists. The server can withdraw it,
      // so Undo is real: it stops opening and the project goes back to the
      // level it was at. Nothing was emailed, so nothing else is out there.
      const undo = () => {
        setSent(null);
        setCopied(false);
        Promise.all(made.map((link) => link.undo())).catch(() => {
          say({
            text: "Couldn’t take the link back. It still opens.",
            keep: true,
            irreversible: true,
          });
        });
      };
      setSent({ to: name, links, undo });
      await copy(links);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  async function copy(links: readonly string[]): Promise<boolean> {
    const wrote = await navigator.clipboard.writeText(links.join("\n")).then(
      () => true,
      () => false,
    );
    setCopied(wrote);
    return wrote;
  }

  if (sent) {
    // The sheet says it all while it is open; once it closes, the capsule
    // keeps Undo in reach for a while longer.
    const finish = () => {
      say({
        text: `Link for ${sent.to} ${copied ? "copied" : "made"}. Undo stops it opening.`,
        undo: sent.undo,
      });
      onClose();
    };
    const copyMove = (
      <Button variant="move-quiet" onClick={() => void copy(sent.links)}>
        <Icon name={copied ? "check" : "link"} size={14} />
        {copied ? "Copied" : one ? "Copy" : "Copy all"}
      </Button>
    );
    return (
      <Sheet
        title={`${sent.to}’s link is ${copied ? "copied" : "ready"}`}
        initialFocus={linkField}
        onClose={finish}
      >
        <div className={sheet["composer"]}>
          <div className={sheet["body"]}>
            {sent.links.map((link, at) => {
              const row = rows[at];
              return (
                <Line
                  key={link}
                  label={one ? "Their link" : (row?.name ?? "Link")}
                >
                  <div className={local["link"]}>
                    <Input
                      variant="surface"
                      ref={at === 0 ? linkField : undefined}
                      readOnly
                      className={sheet["text"]}
                      value={link}
                      aria-label={`Link to ${row?.name ?? what} for ${sent.to}`}
                      onFocus={(event) => event.currentTarget.select()}
                    />
                    {one ? copyMove : null}
                  </div>
                </Line>
              );
            })}
            {one ? null : <div>{copyMove}</div>}
            <p className={local["after"]}>
              {afterSend(sent.to, sent.links.length)}
            </p>
          </div>
          <div className={sheet["foot"]}>
            <span className={sheet["promise"]} />
            <Button
              variant="move-quiet"
              onClick={() => {
                sent.undo();
                say({
                  text: `Taken back. ${sent.to}’s link no longer opens.`,
                  irreversible: true,
                });
              }}
            >
              Undo
            </Button>
            <Button variant="move" onClick={finish}>
              Done
            </Button>
          </div>
        </div>
      </Sheet>
    );
  }

  return (
    <Sheet
      title={`Send ${what}`}
      locked={busy}
      initialFocus={field}
      onClose={onClose}
    >
      <form
        className={sheet["composer"]}
        noValidate
        aria-label={`Send ${what}`}
        onSubmit={(event) => void send(event)}
      >
        <div className={sheet["body"]}>
          <Line
            label="Who it’s for"
            problem={missing ? "Write their name." : null}
          >
            <Input
              variant="surface"
              ref={field}
              className={sheet["text"]}
              aria-label="Who it’s for"
              aria-invalid={missing}
              maxLength={160}
              autoComplete="off"
              placeholder="Their name"
              value={to}
              onChange={(event) => {
                setTo(event.target.value);
                setMissing(false);
              }}
            />
            {offer.length > 0 ? (
              <div
                className={local["known"]}
                aria-label="People you’ve sent to"
              >
                {offer.map((person) => (
                  <button
                    key={person.name}
                    type="button"
                    className={`${sheet["chip"]} ${local["person"]}`}
                    aria-pressed={to.trim() === person.name}
                    disabled={busy}
                    onClick={() => {
                      setTo(person.name);
                      setMissing(false);
                    }}
                  >
                    <Face person={person} size={18} />
                    {person.name}
                  </button>
                ))}
              </div>
            ) : null}
          </Line>
          <Line label="Note (optional)">
            <Input
              variant="surface"
              className={sheet["text"]}
              aria-label="Note"
              maxLength={600}
              autoComplete="off"
              placeholder="A line to go with it, like why you thought of them"
              value={note}
              onChange={(event) => setNote(event.target.value)}
            />
          </Line>
          <p className={local["terms"]}>
            <Icon name="eyeOff" size={14} weight="regular" />
            <span>{sendTerms(rows.length, opens)}</span>
          </p>
        </div>
        <div className={sheet["foot"]}>
          {failed ? (
            <p
              className={`${sheet["promise"]} ${sheet["failed"]}`}
              role="alert"
            >
              That didn’t go through. Try again.
            </p>
          ) : (
            <span className={sheet["promise"]} />
          )}
          <Button variant="move-quiet" disabled={busy} onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="move"
            type="submit"
            hint="↵"
            working={busy ? "Making the link" : undefined}
          >
            {copyLabel(to)}
          </Button>
        </div>
      </form>
    </Sheet>
  );
}
