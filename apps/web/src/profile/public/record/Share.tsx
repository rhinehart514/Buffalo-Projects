"use client";

import { useEffect, useState, type ReactElement, type ReactNode } from "react";

import {
  answerJoinAsk,
  readYourSharing,
  setProjectShareLink,
  turnOffNote,
  type YourSharing,
} from "./ownerActions";
import { ownerToken } from "./ownerClient";
import styles from "./Share.module.css";
import { useWhatItShows, WhatTheySee } from "./WhatTheySee";

import { say } from "@/components/patterns/Say/say";
import { Button } from "@/components/ui/Button";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { Popover } from "@/components/ui/Popover";
import { Check, Link2, Lock } from "@/icons";
import {
  fetchOwnProject,
  fetchYourProjects,
  projectKey,
  PROJECTS,
  useYourProjects,
} from "@/profile/ownerData";
import { WaitingSources } from "@/profile/projects/WaitingSource";
import type { JoinAsk } from "@/projectRecord/joins";
import type { PublicSource } from "@/projectRecord/publicRead";
import type { SharedNoteRead } from "@/projectRecord/shareLinks";
import { useAuthStore } from "@/stores/authStore";
import { readOwner, useOwnerRead, writeOwner } from "@/stores/ownerReads";
import { formatBuffaloDate } from "@/time/buffaloDate";

/*
 * A project leaves only by a link its owner sends, and whoever asked to join
 * from it waits on the owner's yes. Every place that says so (the chip by a
 * project's name, its Share button, the requests on Projects, Settings)
 * reads one entry, so they never disagree, and every change writes it back.
 */

const SHARING = "sharing";
/** How long Copy says "Copied". */
const COPIED_MS = 2000;

async function fetchYourSharing(): Promise<readonly YourSharing[]> {
  const result = await readYourSharing(await ownerToken());
  if (!result.ok) {
    throw new Error(result.error);
  }
  return result.value;
}

function failed(text: string) {
  say({ look: "toast", tone: "failed", text, irreversible: true });
}

function linkUrl(link: string): string {
  return `${window.location.origin}/s/${link}`;
}

async function copy(url: string): Promise<boolean> {
  return navigator.clipboard.writeText(url).then(
    () => true,
    () => false,
  );
}

/** Your projects' links and requests, from the cache every page shares. */
export function useSharing() {
  const uid = useAuthStore((state) => state.user?.uid ?? null);
  const read = useOwnerRead(uid, uid ? SHARING : null, fetchYourSharing);
  const all = read.value;
  const change = (projectId: string, next: Partial<YourSharing>) => {
    if (!uid || !all) {
      return;
    }
    writeOwner(
      uid,
      SHARING,
      all.map((each) =>
        each.projectId === projectId ? { ...each, ...next } : each,
      ),
    );
  };
  return { all, change, again: read.again };
}

/** Where a project stands, in the chip's words. */
export function sharingWords(entry: YourSharing | undefined): {
  readonly state: string;
  readonly detail: string | null;
} {
  const asking = entry?.asks.length ?? 0;
  const notes = entry?.notes.length ?? 0;
  const state = entry?.link ? "Link on" : notes ? "Notes shared" : "Only you";
  if (asking) {
    return { state, detail: `${asking} asking to join` };
  }
  if (!entry?.link && notes) {
    return { state, detail: `${notes} by link` };
  }
  return { state, detail: entry?.link ? "anyone with it can read" : null };
}

/** The owner's request line: "Dev Builder asked to join". */
function askedLine(ask: JoinAsk): string {
  return `${ask.name} asked to join`;
}

/**
 * While a source isn't confirmed as theirs, what the link leaves out, with the
 * step that confirms it beside it.
 */
function NotShownYet({
  projectId,
  waiting,
  alone,
  onChecked,
}: {
  projectId: string;
  waiting: readonly PublicSource[];
  /** Nothing else is connected. */
  alone: boolean;
  onChecked: () => void;
}) {
  const names = waiting.map((source) => source.label).join(" and ");
  return (
    <div className={styles["unconfirmed"]}>
      <p className={styles["state"]}>
        {alone
          ? `${names} stays hidden, and its Stage reads “Not confirmed yet”, until you show it’s yours.`
          : `They won’t see ${names}, or anything read from it, until you show it’s yours.`}
      </p>
      <WaitingSources
        projectId={projectId}
        sources={waiting}
        onChecked={onChecked}
      />
    </div>
  );
}

/** What the project has connected, from the cache its page reads. */
function useItsSources(projectId: string) {
  const uid = useAuthStore((state) => state.user?.uid ?? null);
  const yours = useYourProjects(uid).value;
  const sources =
    yours?.projects.find((item) => item.project.id === projectId)?.project
      .sources ?? [];
  const again = () => {
    if (!uid || !yours) {
      return;
    }
    void readOwner(uid, PROJECTS, fetchYourProjects, { force: true });
    void readOwner(
      uid,
      projectKey(yours.handle, projectId),
      () => fetchOwnProject(yours.handle, projectId),
      { force: true },
    );
  };
  return { sources, again };
}

function stop(event: { stopPropagation: () => void }) {
  event.stopPropagation();
}

/**
 * The link, Copy, Turn off, and anyone asking to join. The same panel opens
 * from the chip, the Share button and the project's settings.
 */
export function SharePanel({
  projectId,
  name,
}: {
  projectId: string;
  name: string;
}) {
  const { all, change } = useSharing();
  const entry = all?.find((each) => each.projectId === projectId);
  const [working, setWorking] = useState(false);
  const { sources, again } = useItsSources(projectId);
  const waiting = sources.filter((source) => source.confirm);
  const shows = useWhatItShows(
    projectId,
    // Renamed, or a source connected or taken off: what it shows moved too.
    `${name}|${sources.map((source) => `${source.label}${source.confirm ? "?" : ""}`).join("|")}`,
  );
  const link = all === undefined ? undefined : (entry?.link ?? null);

  async function answer(ask: JoinAsk, yes: boolean) {
    const before = entry?.asks ?? [];
    change(projectId, {
      asks: before.filter((each) => each.uid !== ask.uid),
    });
    const result = await answerJoinAsk(
      await ownerToken(),
      projectId,
      ask.uid,
      yes,
    ).catch(() => ({ ok: false as const, error: "Couldn’t answer that." }));
    if (!result.ok) {
      change(projectId, { asks: before });
      failed(result.error);
      return;
    }
    say({
      look: "toast",
      tone: "done",
      text:
        result.value === "joined"
          ? `${ask.name} is on ${name}`
          : `${ask.name} wasn’t added`,
      irreversible: true,
    });
  }

  async function turn(on: boolean) {
    setWorking(true);
    const result = await setProjectShareLink(
      await ownerToken(),
      projectId,
      on,
    ).catch(() => ({ ok: false as const, error: "Couldn’t change the link." }));
    setWorking(false);
    if (!result.ok) {
      failed(result.error);
      return;
    }
    change(projectId, { link: result.value.link });
    if (on) {
      // Making the link copies it: the next thing anyone does is paste it.
      const made = result.value.link;
      const copied = made ? await copy(linkUrl(made)) : false;
      say({
        look: "toast",
        tone: "done",
        text: copied
          ? "Link copied. Anyone you send it to can read it."
          : "Link on. Anyone you send it to can read it.",
        irreversible: true,
      });
      return;
    }
    // Turning the link off leaves anyone who already asked waiting.
    const waiting = entry?.asks[0];
    if (waiting) {
      say({
        look: "toast",
        tone: "done",
        text: `Link off. ${waiting.name}’s request to join is still waiting.`,
        action: {
          label: "Decline",
          onClick: () => void answer(waiting, false),
        },
        irreversible: true,
      });
      return;
    }
    say({
      look: "toast",
      tone: "done",
      text: `${name} is back to only you`,
      irreversible: true,
    });
  }

  const url = link ? linkUrl(link) : null;
  return (
    <div className={styles["panel"]}>
      <WhatTheySee
        projectId={projectId}
        on={Boolean(url)}
        shows={shows}
        onChanged={again}
      />
      {waiting.length ? (
        <NotShownYet
          projectId={projectId}
          waiting={waiting}
          alone={waiting.length === sources.length}
          onChecked={again}
        />
      ) : null}
      {url ? (
        <>
          <span className={styles["stateRow"]}>
            <p className={styles["state"]}>
              Anyone with this link can read it.
            </p>
            <ConfirmButton
              label="Turn off"
              confirm="Turn off link"
              keep="Keep it"
              busy={working}
              onConfirm={() => void turn(false)}
            />
          </span>
          <span className={styles["linkRow"]}>
            <code className={styles["code"]}>{url}</code>
            <CopyLink url={url} />
          </span>
        </>
      ) : (
        <>
          <p className={styles["state"]}>
            Only you see it until you send someone its link.
          </p>
          <Button
            variant="secondary"
            size="sm"
            // Nobody sends what they haven't been shown.
            disabled={
              working ||
              link === undefined ||
              shows.read.status !== "ready" ||
              shows.read.stale !== undefined
            }
            onClick={() => void turn(true)}
          >
            Make and copy a link
          </Button>
        </>
      )}
      {entry?.notes.length ? (
        <SharedNotes projectId={projectId} notes={entry.notes} />
      ) : null}
      {entry?.asks.length ? (
        <ul className={styles["asks"]} aria-label="Asking to join">
          {entry.asks.map((ask) => (
            <li key={ask.uid}>
              <span>{askedLine(ask)}</span>
              <span className={styles["row"]}>
                <Button size="xs" onClick={() => void answer(ask, true)}>
                  Add
                </Button>
                <Button
                  variant="ghost"
                  size="xs"
                  onClick={() => void answer(ask, false)}
                >
                  Decline
                </Button>
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

/**
 * Notes shared by link without the project, usually by an agent
 * (buffalo.share): each with Copy and Turn off.
 */
function SharedNotes({
  projectId,
  notes,
}: {
  projectId: string;
  notes: readonly SharedNoteRead[];
}) {
  const { change } = useSharing();

  async function off(note: SharedNoteRead) {
    const before = notes;
    change(projectId, {
      notes: notes.filter((each) => each.token !== note.token),
    });
    const result = await turnOffNote(
      await ownerToken(),
      projectId,
      note.token,
    ).catch(() => ({ ok: false as const, error: "Couldn’t turn it off." }));
    if (!result.ok) {
      change(projectId, { notes: before });
      failed(result.error);
      return;
    }
    say({
      look: "toast",
      tone: "done",
      text: "Note link off",
      irreversible: true,
    });
  }

  return (
    <ul className={styles["asks"]} aria-label="Notes shared by link">
      {notes.map((note) => (
        <li key={note.token}>
          <span className={styles["noteLine"]}>
            <span className={styles["noteText"]}>{note.text}</span>
            <span className={styles["note"]}>
              {note.by.kind === "agent" ? `${note.by.label} · ` : ""}
              {formatBuffaloDate(note.createdAt, {
                month: "short",
                year: undefined,
              })}
            </span>
          </span>
          <span className={styles["row"]}>
            <Button
              variant="ghost"
              size="xs"
              onClick={() =>
                void copy(linkUrl(note.token)).then((done) =>
                  done
                    ? say({
                        look: "toast",
                        text: "Link copied",
                        irreversible: true,
                      })
                    : failed("Copy didn’t work here"),
                )
              }
            >
              Copy
            </Button>
            <Button variant="ghost" size="xs" onClick={() => void off(note)}>
              Turn off
            </Button>
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Copy, then "Copied" on the button itself for a moment. */
function CopyLink({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) {
      return undefined;
    }
    const timer = window.setTimeout(() => setCopied(false), COPIED_MS);
    return () => window.clearTimeout(timer);
  }, [copied]);
  return (
    <>
      <Button
        variant="secondary"
        size="sm"
        widest="Copy link"
        onClick={() =>
          void copy(url).then((done) =>
            done ? setCopied(true) : failed("Select it and copy instead"),
          )
        }
      >
        {copied ? (
          <>
            <Check size={14} aria-hidden="true" />
            Copied
          </>
        ) : (
          "Copy link"
        )}
      </Button>
      <span role="status" className="sr-only">
        {copied ? "Link copied" : ""}
      </span>
    </>
  );
}

function SharePopover({
  projectId,
  name,
  trigger,
  children,
}: {
  projectId: string;
  name: string;
  trigger: ReactElement;
  children: ReactNode;
}) {
  return (
    <Popover.Root>
      <Popover.Trigger render={trigger}>{children}</Popover.Trigger>
      <Popover.Content
        align="end"
        className={styles["popover"]}
        // A chip sits inside a table row that opens on click; nothing in
        // here (portalled, but still a React child) may open it too.
        onClick={stop}
        onKeyDown={stop}
      >
        <Popover.Title className={styles["title"]}>Share {name}</Popover.Title>
        <SharePanel projectId={projectId} name={name} />
      </Popover.Content>
    </Popover.Root>
  );
}

/**
 * One chip by a project's name: "Only you", "Link on · anyone with it can
 * read" or "Link on · 1 asking to join". It opens the sharing in place.
 * `onlyShared` draws nothing while the project is only yours (a table row).
 */
export function SharingChip({
  projectId,
  name,
  onlyShared = false,
  brief = false,
}: {
  projectId: string;
  name: string;
  onlyShared?: boolean;
  /** In a narrow table cell: the mark alone, its words on hover and aloud. */
  brief?: boolean;
}) {
  const { all } = useSharing();
  // A project you're on but don't own isn't yours to share.
  const entry = all?.find((each) => each.projectId === projectId);
  if (!entry) {
    return null;
  }
  const words = sharingWords(entry);
  const shared =
    Boolean(entry.link) || entry.asks.length > 0 || entry.notes.length > 0;
  if (onlyShared && !shared) {
    return null;
  }
  const Glyph = entry.link || entry.notes.length ? Link2 : Lock;
  return (
    <SharePopover
      projectId={projectId}
      name={name}
      trigger={
        <Button
          variant="ghost"
          size="xs"
          className={styles["chip"]}
          data-shared={shared ? "" : undefined}
          data-asking={entry.asks.length ? "" : undefined}
          data-brief={brief ? "" : undefined}
          onClick={stop}
          onKeyDown={stop}
          title={brief ? words.state : undefined}
          aria-label={`Sharing: ${words.state}${words.detail ? `, ${words.detail}` : ""}`}
        />
      }
    >
      <Glyph size={14} aria-hidden="true" />
      {brief && !entry.asks.length ? null : <span>{words.state}</span>}
      {words.detail ? (
        <span className={styles["detail"]}>· {words.detail}</span>
      ) : null}
    </SharePopover>
  );
}

/** The project bar's Share, beside its one blue move. Owners only. */
export function ShareButton({
  projectId,
  name,
}: {
  projectId: string;
  name: string;
}) {
  const { all } = useSharing();
  if (all !== undefined && !all.some((each) => each.projectId === projectId)) {
    return null;
  }
  return (
    <SharePopover
      projectId={projectId}
      name={name}
      trigger={
        <Button
          variant="secondary"
          size="sm"
          className={styles["shareButton"]}
        />
      }
    >
      Share
    </SharePopover>
  );
}

/**
 * Anyone waiting on a yes, pinned at the top of Projects:
 * "Dev Builder asked to join Bakery delivery · Add · Decline".
 */
export function JoinRequests() {
  const { all } = useSharing();
  const waiting = (all ?? []).flatMap((entry) =>
    entry.asks.map((ask) => ({ entry, ask })),
  );
  if (!waiting.length) {
    return null;
  }
  return (
    <section className={styles["requests"]} aria-label="Asking to join">
      {waiting.map(({ entry, ask }) => (
        <RequestRow
          key={`${entry.projectId}:${ask.uid}`}
          entry={entry}
          ask={ask}
        />
      ))}
    </section>
  );
}

function RequestRow({ entry, ask }: { entry: YourSharing; ask: JoinAsk }) {
  const { all, change } = useSharing();
  const [working, setWorking] = useState(false);

  async function answer(yes: boolean) {
    setWorking(true);
    const before =
      all?.find((each) => each.projectId === entry.projectId)?.asks ?? [];
    change(entry.projectId, {
      asks: before.filter((each) => each.uid !== ask.uid),
    });
    const result = await answerJoinAsk(
      await ownerToken(),
      entry.projectId,
      ask.uid,
      yes,
    ).catch(() => ({ ok: false as const, error: "Couldn’t answer that." }));
    setWorking(false);
    if (!result.ok) {
      change(entry.projectId, { asks: before });
      failed(result.error);
      return;
    }
    say({
      look: "toast",
      tone: "done",
      text:
        result.value === "joined"
          ? `${ask.name} is on ${entry.name}`
          : `${ask.name} wasn’t added`,
      irreversible: true,
    });
  }

  return (
    <p className={styles["request"]}>
      <span>
        {askedLine(ask)} <b>{entry.name}</b>
      </span>
      <span className={styles["row"]}>
        <Button size="xs" disabled={working} onClick={() => void answer(true)}>
          Add
        </Button>
        <Button
          variant="ghost"
          size="xs"
          disabled={working}
          onClick={() => void answer(false)}
        >
          Decline
        </Button>
      </span>
    </p>
  );
}

/** Copy a project's link, and say so. */
export function copyShareLink(link: string) {
  void copy(linkUrl(link)).then((copied) =>
    copied
      ? say({ look: "toast", text: "Link copied", irreversible: true })
      : failed("Copy didn’t work here"),
  );
}

/** Turn a project's link off from a list (Settings), and say so. */
export async function turnOffShareLink(
  entry: YourSharing,
  change: ReturnType<typeof useSharing>["change"],
) {
  const result = await setProjectShareLink(
    await ownerToken(),
    entry.projectId,
    false,
  ).catch(() => ({ ok: false as const, error: "Couldn’t change the link." }));
  if (!result.ok) {
    failed(result.error);
    return;
  }
  change(entry.projectId, { link: null });
  say({
    look: "toast",
    tone: "done",
    text: `${entry.name} is back to only you`,
    irreversible: true,
  });
}
