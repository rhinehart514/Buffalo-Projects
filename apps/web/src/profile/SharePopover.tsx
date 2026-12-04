"use client";

import { useState, type FormEvent } from "react";

import { usePublicPagesOpen } from "./ProfileShell";
import local from "./SharePopover.module.css";
import type { PersonRef, ProjectRow } from "./tableModel";
import type { ProfileActions } from "./useProfile";

import { say } from "@/components/patterns/Say/say";
import { Button } from "@/components/ui/Button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/DropdownMenu";
import { Face } from "@/components/ui/Face";
import { Icon } from "@/components/ui/Icon";
import { Input } from "@/components/ui/Input";
import { Popover } from "@/components/ui/Popover";
import type { SharingLevel } from "@/projectImport/model";

/** How far a project can be let out, narrowest first, in the words to show. */
const LEVELS: readonly {
  readonly level: SharingLevel;
  readonly word: string;
  /** Who can open it at that level, in a clause. */
  readonly means: string;
}[] = [
  { level: "private", word: "Private", means: "Only you" },
  { level: "team", word: "Team", means: "You and your team" },
  { level: "link", word: "Link only", means: "Anyone with the link" },
  { level: "public", word: "Public", means: "Anyone, and on your page" },
];

/**
 * The levels a project can be set to. While public pages are closed, Public
 * reaches no one: it is offered only to a project already set to it, so that
 * choice can still be seen and left. Pure.
 */
export function levelsFor(
  current: SharingLevel | null,
  publicOpen: boolean,
): typeof LEVELS {
  return LEVELS.filter(
    (item) => item.level !== "public" || publicOpen || current === "public",
  );
}

/**
 * What the project's page shows anyone who can open it, read from what that
 * page renders (profile/public/project/ProjectPage) and only the parts this
 * project has. Link only and Public show the same page; Public adds credit
 * both sides confirmed. Pure.
 */
export function whatThePageShows(
  row: Pick<ProjectRow, "line" | "domain" | "linked">,
): { readonly words: string; readonly publicOnly?: true }[] {
  return [
    { words: "Its name" },
    ...(row.line ? [{ words: "Its one line" }] : []),
    ...(row.domain
      ? [{ words: `Its address, ${row.domain}, and Live when it answers` }]
      : []),
    ...(row.linked ? [] : [{ words: "Its code on GitHub" }]),
    { words: "Your name, linking to your page" },
    { words: "Asks you publish" },
    {
      words: row.linked
        ? "Work you log"
        : "Work you log, and its GitHub releases",
    },
    { words: "Facts read about it, each with its source" },
    { words: "People credited, once you both say yes", publicOnly: true },
    { words: "Vouches for it, marked as not confirmed", publicOnly: true },
  ];
}

/** "@login" still names someone by their GitHub login, where a face comes from. */
const LOGIN = /^@([a-z\d](?:[a-z\d-]{0,37}[a-z\d])?)$/i;
const KNOWN_SHOWN = 4;

/** Sets the level; the page shows it at once, and a refusal rejects. */
function levelSetter(row: ProjectRow, actions: ProfileActions) {
  return (
    level: SharingLevel,
    named: readonly string[] = row.sharing.named,
  ): Promise<void> =>
    row.projectId
      ? actions.share(row.projectId, level, named)
      : Promise.resolve();
}

/**
 * Who can see a project, as a compact menu beside Share: its trigger is the
 * level's word, and picking a level takes effect at once.
 */
export function LevelMenu({
  row,
  actions,
}: {
  row: ProjectRow;
  actions: ProfileActions;
}) {
  const publicOpen = usePublicPagesOpen();
  const setLevel = levelSetter(row, actions);
  const current = row.sharing.level;
  if (!row.projectId || !current) {
    return null;
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="sm"
            aria-label={`Who can see it: ${row.sharing.word}. Change`}
          />
        }
      >
        {current === "private" ? <Icon name="lock" size={14} /> : null}
        {row.sharing.word}
        <Icon name="chevronDown" size={14} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {levelsFor(current, publicOpen).map((item) => (
          <DropdownMenuItem
            key={item.level}
            onClick={() => {
              if (item.level !== current) {
                setLevel(item.level).catch(() =>
                  say({
                    text: "Couldn’t change who can see it. Try again.",
                    keep: true,
                    irreversible: true,
                  }),
                );
              }
            }}
          >
            <span className={local["item"]}>
              <span>{item.word}</span>
              <span className={local["means"]}>{item.means}</span>
            </span>
            <span className={local["mark"]}>
              {item.level === current ? <Icon name="check" size={14} /> : null}
            </span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * Share, the project's one move: a small popover with how far it is let out,
 * its link to copy, a person to give their own link to, and who can see it
 * now. Giving someone a link names them, lets a private project out as far
 * as Link only, copies their link and keeps Undo in reach. What Link only and
 * Public show waits under a disclosure.
 */
export function SharePopover({
  row,
  actions,
  you,
  known,
  open,
  onOpenChange,
  copying,
  onCopy,
}: {
  row: ProjectRow;
  actions: ProfileActions;
  you: PersonRef | null;
  /** People the owner already has something with. */
  known: readonly PersonRef[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** What the copy move says now: copying, just copied, or neither. */
  copying: "idle" | "working" | "copied";
  onCopy: () => void;
}) {
  const publicOpen = usePublicPagesOpen();
  const setLevel = levelSetter(row, actions);
  const [failed, setFailed] = useState(false);
  const [to, setTo] = useState("");
  const [busy, setBusy] = useState(false);
  const [sendFailed, setSendFailed] = useState(false);
  // A link that couldn't reach the clipboard stays here to copy by hand.
  const [made, setMade] = useState<{ to: string; url: string } | null>(null);
  const current = row.sharing.level;
  if (!row.projectId || !current) {
    return null;
  }
  const levels = levelsFor(current, publicOpen);
  const meaning = levels.find((item) => item.level === current)?.means ?? "";
  const has = new Set(row.people.map((person) => person.name));
  const offer = known
    .filter((person) => !person.anyone && !has.has(person.name))
    .filter((person) =>
      to.trim()
        ? person.name.toLowerCase().startsWith(to.trim().toLowerCase()) &&
          person.name !== to.trim()
        : true,
    )
    .slice(0, KNOWN_SHOWN);
  const shows = whatThePageShows(row);
  const outside = current === "link" || current === "public";
  const team = current === "private" ? [] : row.sharing.team;

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = to.trim();
    if (!name || busy) {
      return;
    }
    setBusy(true);
    setSendFailed(false);
    setMade(null);
    const login = LOGIN.exec(name)?.[1];
    try {
      const link = await actions.send({
        row,
        to: login ?? name,
        github: login,
        note: "",
      });
      const copied = await navigator.clipboard.writeText(link.url).then(
        () => true,
        () => false,
      );
      if (!copied) {
        setMade({ to: name, url: link.url });
      }
      setTo("");
      // The link is live the moment it exists. Undo is real: it stops
      // opening and the project goes back to the level it was at.
      say({
        text: `Link for ${name} ${copied ? "copied" : "made"}. Undo stops it opening.`,
        undo: () => {
          setMade(null);
          link.undo().catch(() =>
            say({
              text: "Couldn’t take the link back. It still opens.",
              keep: true,
              irreversible: true,
            }),
          );
        },
      });
    } catch {
      setSendFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Popover.Root open={open} onOpenChange={onOpenChange}>
      <Popover.Trigger render={<Button variant="move" size="sm" hint="s" />}>
        Share
      </Popover.Trigger>
      <Popover.Content
        align="end"
        className={local["pop"]}
        aria-label="Share this project"
      >
        <div className={local["linkRow"]}>
          <p className={local["means"]}>{meaning}.</p>
          <Button
            variant="secondary"
            size="sm"
            disabled={copying === "working"}
            onClick={onCopy}
          >
            <Icon name={copying === "copied" ? "check" : "link"} size={14} />
            {copying === "copied" ? "Copied" : "Copy link"}
          </Button>
        </div>

        {current === "private" ? (
          // Said before the move, not after: a person's link opens the
          // project, so adding one lets a private project out to Link only.
          <p className={local["means"]}>
            Adding someone opens it to Link only.
          </p>
        ) : null}
        <form
          className={local["add"]}
          noValidate
          onSubmit={(event) => void send(event)}
        >
          <Input
            variant="surface"
            className={local["field"]}
            aria-label="Add a person by name"
            placeholder="Add a person by name"
            maxLength={160}
            autoComplete="off"
            value={to}
            onChange={(event) => {
              setTo(event.target.value);
              setSendFailed(false);
            }}
          />
          <Button
            variant="secondary"
            size="sm"
            type="submit"
            disabled={!to.trim()}
            status={busy ? "pending" : undefined}
          >
            Add
          </Button>
        </form>
        {offer.length > 0 ? (
          <div className={local["known"]} aria-label="People you know">
            {offer.map((person) => (
              <Button
                key={person.name}
                variant="ghost"
                size="xs"
                onClick={() => setTo(person.name)}
              >
                <Face person={person} size={18} />
                {person.name}
              </Button>
            ))}
          </div>
        ) : null}
        {made ? (
          <Input
            variant="surface"
            readOnly
            className={local["field"]}
            value={made.url}
            aria-label={`${made.to}’s link`}
            onFocus={(event) => event.currentTarget.select()}
          />
        ) : null}
        {sendFailed ? (
          <p role="alert" className={local["failed"]}>
            That didn’t go through. Try again.
          </p>
        ) : null}

        <ul className={local["people"]} aria-label="Who can see it now">
          <li>
            <Face
              person={you ?? { name: "You", initials: "Y", photo: null }}
              size={22}
            />
            <span>You</span>
          </li>
          {team.map((member) => (
            <li key={member.name}>
              <Face person={member} size={22} />
              <span className={local["who"]}>{member.name}</span>
              {row.sharing.named.includes(member.name) ? (
                <Button
                  variant="ghost"
                  size="xs"
                  aria-label={`Take ${member.name} off`}
                  onClick={() => {
                    setFailed(false);
                    setLevel(
                      current,
                      row.sharing.named.filter((name) => name !== member.name),
                    ).catch(() => setFailed(true));
                  }}
                >
                  <Icon name="x" size={12} />
                </Button>
              ) : null}
            </li>
          ))}
          {outside ? (
            <li>
              <Face
                person={{
                  name: "Anyone with the link",
                  initials: "",
                  photo: null,
                  anyone: true,
                }}
                size={22}
              />
              <span>Anyone with the link</span>
            </li>
          ) : null}
        </ul>

        <details className={local["shows"]}>
          <summary>What Link only and Public show</summary>
          <ul>
            {shows.map((item) => (
              <li key={item.words}>
                {item.words}
                {item.publicOnly && current !== "public" ? (
                  <span className={local["means"]}> · Public only</span>
                ) : null}
              </li>
            ))}
          </ul>
        </details>

        {failed ? (
          <p role="alert" className={local["failed"]}>
            Couldn’t change who can see it. Try again.
          </p>
        ) : null}
      </Popover.Content>
    </Popover.Root>
  );
}
