"use client";

import type { RecordStage } from "@buffalo/schema";
import { useState } from "react";

import styles from "./projects.module.css";

import { say } from "@/components/patterns/Say/say";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { PenLine } from "@/icons";
import { whyFailed } from "@/lib/http/whyFailed";
import { looksLikeAddress } from "@/profile/projectsHomeContracts";
import { Clash } from "@/profile/public/record/Clash";
import type {
  ProjectAgent,
  YourProject,
} from "@/profile/public/record/ownerActions";
import { stageProof } from "@/projectRecord/nextStage";
import { timeAgo } from "@/time/ago";
import { BUFFALO_TIME_ZONE } from "@/time/buffaloDate";

/*
 * One project as a frame: the same object on the canvas, in the phone stack
 * and at the head of its own page. Also the small words every pane shares.
 */

/** An agent counts as at work for ten minutes after it last wrote. */
export const WORKING_FOR_MS = 10 * 60 * 1000;

/** What moves a project to a Stage. A typed sentence never does. */
export const proofOf = (stage: RecordStage): string =>
  stageProof(stage) ?? "Your words";

/** The step after a Stage, and what a person can paste to take it. */
function nextOf(
  stage: RecordStage,
): { readonly text: string; readonly paste: string | null } | null {
  switch (stage) {
    case "idea":
      return {
        text: "Moves once something is read from a place the work shows up: a site, shop, channel or repo.",
        paste: "Paste its address",
      };
    case "building":
      return { text: `Live: ${proofOf("live")}.`, paste: "Paste its site" };
    case "live":
      return { text: `Used: ${proofOf("used")}.`, paste: null };
    case "used":
      return { text: `Paid: ${proofOf("paid")}.`, paste: null };
    case "paid":
      return null;
  }
}

export interface Cursor {
  readonly id: string;
  readonly label: string;
  readonly did: string;
  readonly at: string;
  readonly working: boolean;
}

/** One frame on the canvas: a kept project or the draft being typed. */
export interface FrameModel {
  readonly id: string;
  readonly number: string;
  readonly name: string;
  readonly href: string | null;
  readonly kicker: string;
  readonly stage: RecordStage;
  readonly now: string;
  readonly next: {
    readonly text: string;
    readonly paste: string | null;
  } | null;
  readonly cursors: readonly Cursor[];
  readonly draft: boolean;
  readonly busy: boolean;
}

/**
 * Whose project it is and the team it's in, in one quiet line, for one you
 * are on but don't own: "Maya’s · Northside Studio". Null on your own.
 */
export function whoseWords(
  item: Pick<YourProject, "role" | "ownerName" | "team">,
  /**
   * Under a row's name, where the room is one short line: whose alone,
   * "Maya’s" (Peek and the project's page carry its team).
   */
  short = false,
): string | null {
  if (item.role === "owner") {
    return null;
  }
  const owner = item.ownerName ?? "A teammate";
  if (short) {
    return `${owner}’s`;
  }
  const whose = `${owner}’s project`;
  return item.team ? `${whose} · ${item.team.name}` : whose;
}

export function failed(text: string) {
  say({
    look: "toast",
    tone: "failed",
    text: whyFailed(text),
    irreversible: true,
  });
}

/**
 * The name, edited where it is read: click it, type, Enter or click away to
 * keep it, Escape to leave it as it was.
 */
export function EditableName({
  name,
  onRename,
}: {
  name: string;
  /**
   * Saves it over the name they saw. `now` is the name someone else gave it
   * meanwhile, which refused it.
   */
  onRename: (
    name: string,
    seen: string,
  ) => Promise<{ readonly saved: boolean; readonly now?: string }>;
}) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(name);
  const [saving, setSaving] = useState(false);
  // The name when they started, so one given meanwhile is never undone.
  const [seen, setSeen] = useState(name);
  const [now, setNow] = useState<string | null>(null);

  const stop = () => {
    setNow(null);
    setEditing(false);
  };
  const finish = async (over: string) => {
    const next = value.trim();
    if (!next || next === over) {
      stop();
      return;
    }
    setSaving(true);
    const done = await onRename(next, over);
    setSaving(false);
    if (done.now !== undefined) {
      setNow(done.now);
    } else if (done.saved) {
      stop();
    }
  };

  if (!editing) {
    return (
      <Button
        variant="surface"
        className={styles["rename"]}
        title="Rename"
        aria-label={`${name}. Rename`}
        onClick={() => {
          setValue(name);
          setSeen(name);
          setEditing(true);
        }}
      >
        {name}
        <PenLine aria-hidden="true" />
      </Button>
    );
  }
  return (
    <>
      <Input
        variant="surface"
        className={styles["renameField"]}
        aria-label="Project name"
        value={value}
        maxLength={120}
        disabled={saving}
        autoFocus
        onFocus={(event) => event.currentTarget.select()}
        onChange={(event) => setValue(event.target.value)}
        onBlur={() => {
          // Someone else named it: leaving the field doesn't choose for them.
          if (now === null) {
            void finish(seen);
          }
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            void finish(now ?? seen);
          } else if (event.key === "Escape") {
            // Escape leaves the name, not the sheet it sits in.
            event.stopPropagation();
            stop();
          }
        }}
      />
      {now === null ? null : (
        <Clash
          now={now}
          busy={saving}
          onYours={() => void finish(now)}
          onTheirs={stop}
        />
      )}
    </>
  );
}

export function projectFrame(item: YourProject, index: number): FrameModel {
  const { project } = item;
  const words = project.description || project.name;
  const address = looksLikeAddress(words);
  return {
    id: project.id,
    number: `P-${String(index + 1).padStart(2, "0")}`,
    name: project.name,
    href: project.path,
    kicker: item.since ? `kept ${shortDate(item.since)}` : "kept",
    stage: project.stage,
    now:
      project.stage !== "idea"
        ? project.lastSourcedAt
          ? `read ${timeAgo(project.lastSourcedAt)}`
          : "read from its source"
        : address
          ? "its address; nothing has passed a check yet"
          : `your words, ${item.since ? shortDate(item.since) : "kept"}`,
    next: nextOf(project.stage),
    cursors: item.agents
      .filter((agent) => agent.here)
      .slice(0, 3)
      .map((agent) => ({
        id: agent.id,
        label:
          agent.whose === "you"
            ? agent.label
            : `${agent.whose}’s ${agent.label}`,
        did: agent.here?.did ?? "",
        at: agent.here?.at ?? "",
        working: Date.now() - Date.parse(agent.here?.at ?? "") < WORKING_FOR_MS,
      })),
    draft: false,
    busy: false,
  };
}

export function agentState(agent: ProjectAgent): "working" | "idle" {
  const at = agent.here?.at ?? agent.lastUsedAt;
  return at && Date.now() - Date.parse(at) < WORKING_FOR_MS
    ? "working"
    : "idle";
}

/** "Dec 9": a date in Buffalo's time, the year only when it is not this one. */
export function shortDate(iso: string): string {
  const at = new Date(iso);
  return at.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: at.getFullYear() === new Date().getFullYear() ? undefined : "numeric",
    timeZone: BUFFALO_TIME_ZONE,
  });
}

/** "2m", "3h", "2d": how long ago, sized for a cursor tag. */
export function shortAgo(iso: string | null, now: number = Date.now()): string {
  const at = iso ? Date.parse(iso) : Number.NaN;
  if (Number.isNaN(at)) {
    return "not yet";
  }
  const minutes = Math.max(0, Math.floor((now - at) / 60_000));
  if (minutes < 1) {
    return "now";
  }
  if (minutes < 60) {
    return `${minutes}m`;
  }
  if (minutes < 60 * 24) {
    return `${Math.floor(minutes / 60)}h`;
  }
  const days = Math.floor(minutes / (60 * 24));
  return days < 30 ? `${days}d` : timeAgo(iso);
}
