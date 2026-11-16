"use client";

import { useRef, useState, type FormEvent } from "react";

import { Line } from "./OfferingComposer";
import { Move, useSay } from "./parts";
import { Sheet, sheet } from "./Sheet";
import {
  ASKS_FIRST_CHOICES,
  ASKS_FIRST_MAX,
  composeAsksFirst,
  readAsksFirst,
  type AsksFirstChoice,
} from "./TeamAsksFirst";
import t from "./TeamScreen.module.css";

import { Input } from "@/components/ui/Input";
import { teamClient } from "@/teams/client";
import { TEAM_INVITE_DAYS } from "@/teams/contracts";

const NAME_MAX = 60;
const LABEL_MAX = 120;
const ENDS = new Intl.DateTimeFormat("en-US", {
  month: "long",
  day: "numeric",
});

/** The team's name, changed on a sheet with one field. */
export function RenameSheet({
  name,
  onRename,
  onClose,
}: {
  name: string;
  onRename: (name: string) => Promise<void>;
  onClose: () => void;
}) {
  const say = useSay();
  const field = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState(name);
  const [problem, setProblem] = useState<string | null>(null);
  const [working, setWorking] = useState<string | undefined>();

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = draft.trim();
    if (!next) {
      setProblem("Give the team a name.");
      field.current?.focus();
      return;
    }
    if (next === name) {
      onClose();
      return;
    }
    setWorking("Saving");
    try {
      await onRename(next);
      onClose();
    } catch {
      say({ text: "Couldn’t rename the team. Try again.", keep: true });
    } finally {
      setWorking(undefined);
    }
  }

  return (
    <Sheet
      title="Rename the team"
      locked={Boolean(working)}
      initialFocus={field}
      onClose={onClose}
    >
      <form
        className={sheet["composer"]}
        noValidate
        onSubmit={(event) => void save(event)}
      >
        <div className={sheet["body"]}>
          <Line label="The team’s name" problem={problem}>
            <Input
              variant="surface"
              ref={field}
              className={sheet["text"]}
              aria-label="The team’s name"
              aria-invalid={Boolean(problem)}
              maxLength={NAME_MAX}
              autoComplete="off"
              value={draft}
              onChange={(event) => {
                setDraft(event.target.value);
                setProblem(null);
              }}
            />
          </Line>
        </div>
        <div className={sheet["foot"]}>
          <p className={sheet["promise"]}>Everyone on the team sees it.</p>
          <Move tone="quiet" disabled={Boolean(working)} onClick={onClose}>
            Cancel
          </Move>
          <Move type="submit" working={working}>
            Save
          </Move>
        </div>
      </form>
    </Sheet>
  );
}

/**
 * What the assistant checks with a person about before it goes ahead: a few
 * choices, and anything else in the owner's words. Saved as one sentence.
 */
export function AsksFirstSheet({
  text,
  onSave,
  onClose,
}: {
  text: string;
  onSave: (text: string) => Promise<void>;
  onClose: () => void;
}) {
  const say = useSay();
  const [start] = useState(() => readAsksFirst(text));
  const [choices, setChoices] = useState<AsksFirstChoice[]>(start.choices);
  const [other, setOther] = useState(start.other);
  const [problem, setProblem] = useState<string | null>(null);
  const [working, setWorking] = useState<string | undefined>();
  const sentence = composeAsksFirst({ choices, other });

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!sentence) {
      setProblem("Pick at least one, or say what in your own words.");
      return;
    }
    if (sentence.length > ASKS_FIRST_MAX) {
      setProblem("That’s too long to keep. Say it in fewer words.");
      return;
    }
    if (sentence === text) {
      onClose();
      return;
    }
    setWorking("Saving");
    try {
      await onSave(sentence);
      onClose();
    } catch {
      say({ text: "Couldn’t save that. Try again.", keep: true });
    } finally {
      setWorking(undefined);
    }
  }

  return (
    <Sheet
      title="What it checks with you first"
      locked={Boolean(working)}
      onClose={onClose}
    >
      <form
        className={sheet["composer"]}
        noValidate
        onSubmit={(event) => void save(event)}
      >
        <div className={sheet["body"]}>
          <p className={t["lede"]}>
            Before it replies or acts on any of these, the assistant asks a
            person on the team.
          </p>
          <Line label="Always ask about">
            <div className={t["choices"]} role="group" aria-label="Asks about">
              {ASKS_FIRST_CHOICES.map((choice) => {
                const on = choices.includes(choice.key);
                return (
                  <button
                    key={choice.key}
                    type="button"
                    className={sheet["chip"]}
                    aria-pressed={on}
                    onClick={() => {
                      setChoices((now) =>
                        on
                          ? now.filter((key) => key !== choice.key)
                          : [...now, choice.key],
                      );
                      setProblem(null);
                    }}
                  >
                    {choice.label}
                  </button>
                );
              })}
            </div>
          </Line>
          <Line label="Something else" problem={problem}>
            <Input
              variant="surface"
              className={sheet["text"]}
              aria-label="Something else"
              aria-invalid={Boolean(problem)}
              maxLength={ASKS_FIRST_MAX}
              autoComplete="off"
              placeholder="Like refunds, or hiring someone"
              value={other}
              onChange={(event) => {
                setOther(event.target.value);
                setProblem(null);
              }}
            />
          </Line>
          {sentence ? (
            <p className={t["readBack"]} aria-live="polite">
              {sentence}.
            </p>
          ) : null}
        </div>
        <div className={sheet["foot"]}>
          <p className={sheet["promise"]}>It never decides these alone.</p>
          <Move tone="quiet" disabled={Boolean(working)} onClick={onClose}>
            Cancel
          </Move>
          <Move type="submit" working={working}>
            Save
          </Move>
        </div>
      </form>
    </Sheet>
  );
}

/**
 * A link to send someone yourself: who it's for (a note only the inviter
 * keeps), then the link, to copy. Nothing is emailed.
 */
export function InviteSheet({
  teamId,
  onClose,
}: {
  teamId: string;
  onClose: () => void;
}) {
  const say = useSay();
  const field = useRef<HTMLInputElement>(null);
  const [label, setLabel] = useState("");
  const [made, setMade] = useState<{ url: string; ends: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [working, setWorking] = useState<string | undefined>();
  const [error, setError] = useState<string | null>(null);

  async function make(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (made) {
      await copy(made.url);
      return;
    }
    setWorking("Making it");
    setError(null);
    try {
      const url = await teamClient.invite(teamId, label.trim());
      const ends = ENDS.format(
        new Date(Date.now() + TEAM_INVITE_DAYS * 86_400_000),
      );
      setMade({ url, ends });
    } catch {
      setError("Couldn’t make the link. Try again.");
    } finally {
      setWorking(undefined);
    }
  }

  async function copy(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      say({ text: "Link copied. Send it yourself." });
    } catch {
      say({
        text: "Your browser didn’t allow copying. Select the link and copy it.",
        keep: true,
      });
    }
  }

  return (
    <Sheet
      title="Invite someone"
      locked={Boolean(working)}
      initialFocus={made ? undefined : field}
      onClose={onClose}
    >
      <form
        className={sheet["composer"]}
        noValidate
        onSubmit={(event) => void make(event)}
      >
        <div className={sheet["body"]}>
          {made ? (
            <Line label={label.trim() ? `For ${label.trim()}` : "Their link"}>
              <Input
                variant="surface"
                readOnly
                className={`${sheet["text"]} ${t["link"]}`}
                aria-label="The invite link"
                value={made.url}
                onFocus={(event) => event.currentTarget.select()}
              />
              <p className={t["lede"]}>
                Whoever opens it joins the team. It works for one person and
                ends on {made.ends}.
              </p>
            </Line>
          ) : (
            <Line label="Who it’s for">
              <Input
                variant="surface"
                ref={field}
                className={sheet["text"]}
                aria-label="Who it’s for"
                maxLength={LABEL_MAX}
                autoComplete="off"
                placeholder="Their name"
                value={label}
                onChange={(event) => setLabel(event.target.value)}
              />
              <p className={t["lede"]}>A note for you. They won’t see it.</p>
            </Line>
          )}
          {error ? (
            <p role="alert" className={sheet["failed"]}>
              {error}
            </p>
          ) : null}
        </div>
        <div className={sheet["foot"]}>
          <p className={sheet["promise"]}>
            {made
              ? "Nothing is emailed. Send it yourself."
              : "You’ll get a link to send them."}
          </p>
          <Move tone="quiet" disabled={Boolean(working)} onClick={onClose}>
            {made ? "Done" : "Cancel"}
          </Move>
          <Move type="submit" working={working}>
            {made ? (copied ? "Copied" : "Copy link") : "Make the link"}
          </Move>
        </div>
      </form>
    </Sheet>
  );
}
