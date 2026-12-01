"use client";

import { useRef, useState, type FormEvent } from "react";

import { person } from "./modelShared";
import { Line } from "./OfferingComposer";
import t from "./TeamScreen.module.css";

import { say } from "@/components/patterns/Say/say";
import { Sheet, sheet } from "@/components/patterns/Sheet";
import { Button } from "@/components/ui/Button";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { Face } from "@/components/ui/Face";
import { Input } from "@/components/ui/Input";
import { cn } from "@/lib/utils";
import { teamClient } from "@/teams/client";
import { TEAM_INVITE_DAYS, type TeamPerson } from "@/teams/contracts";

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
      say({
        text: "Couldn’t rename the team. Try again.",
        keep: true,
        irreversible: true,
      });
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
          <Button
            variant="move-quiet"
            disabled={Boolean(working)}
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button variant="move" type="submit" working={working}>
            Save
          </Button>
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
      say({ text: "Link copied. Send it yourself.", irreversible: true });
    } catch {
      say({
        text: "Your browser didn’t allow copying. Select the link and copy it.",
        keep: true,
        irreversible: true,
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
                className={cn(sheet["text"], t["link"])}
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
          <Button
            variant="move-quiet"
            disabled={Boolean(working)}
            onClick={onClose}
          >
            {made ? "Done" : "Cancel"}
          </Button>
          <Button variant="move" type="submit" working={working}>
            {made ? (copied ? "Copied" : "Copy link") : "Make the link"}
          </Button>
        </div>
      </form>
    </Sheet>
  );
}

/**
 * The owner hands the team to someone already on it, asked twice in place.
 * The owner stays on as a member and can leave like anyone after.
 */
export function HandOverSheet({
  members,
  onHandOver,
  onClose,
}: {
  members: readonly TeamPerson[];
  onHandOver: (uid: string, name: string) => Promise<void>;
  onClose: () => void;
}) {
  const [working, setWorking] = useState<string | null>(null);

  async function hand(member: TeamPerson) {
    setWorking(member.uid);
    try {
      await onHandOver(member.uid, member.name);
      onClose();
    } catch {
      say({
        text: "Couldn’t hand the team over. You still own it.",
        keep: true,
        irreversible: true,
      });
    } finally {
      setWorking(null);
    }
  }

  return (
    <Sheet
      title="Hand the team over"
      locked={Boolean(working)}
      onClose={onClose}
    >
      <div className={sheet["composer"]}>
        <div className={sheet["body"]}>
          <p className={t["lede"]}>
            The new owner can rename the team, remove people, end invites and
            delete it. You stay on as a member.
          </p>
          <div className={t["handRows"]}>
            {members.map((member) => (
              <div key={member.uid} className={t["handRow"]}>
                <Face
                  person={person(member.name, member.login ?? undefined)}
                  size={28}
                />
                <span className={t["handName"]}>{member.name}</span>
                <ConfirmButton
                  label="Make owner"
                  confirm={`Hand it to ${member.name}`}
                  keep="Cancel"
                  busy={working === member.uid}
                  onConfirm={() => void hand(member)}
                />
              </div>
            ))}
          </div>
        </div>
        <div className={sheet["foot"]}>
          <p className={sheet["promise"]}>
            Only the new owner can hand it back.
          </p>
          <Button
            variant="move-quiet"
            disabled={Boolean(working)}
            onClick={onClose}
          >
            Cancel
          </Button>
        </div>
      </div>
    </Sheet>
  );
}
