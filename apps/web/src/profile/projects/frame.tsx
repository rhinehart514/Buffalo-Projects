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
import { timeAgo } from "@/profile/public/components/checkedAgo";
import type {
  ProjectAgent,
  YourProject,
} from "@/profile/public/record/ownerActions";
import { BUFFALO_TIME_ZONE } from "@/time/buffaloDate";

/*
 * One project as a frame: the same object on the canvas, in the phone stack
 * and at the head of its own page. Also the small words every pane shares.
 */

/** An agent counts as at work for ten minutes after it last wrote. */
export const WORKING_FOR_MS = 10 * 60 * 1000;

/**
 * What moves a project to each Stage, word for word what the record reads
 * (`stageFrom` in projectRecord/core.ts). A typed sentence never moves it.
 */
export const PROOF: Readonly<Record<RecordStage, string>> = {
  idea: "Your words",
  building: "A commit read from its repo",
  live: "A deploy, or its site passing a check",
  used: "A user count from its own source",
  paid: "A live payment",
};

/** The step after each Stage, and what a person can paste to take it. */
export const NEXT: Readonly<
  Record<
    RecordStage,
    { readonly text: string; readonly paste: string | null } | null
  >
> = {
  idea: {
    text: "Building, once a commit is read from its repo.",
    paste: "Paste its repo",
  },
  building: {
    text: "Live, once it deploys or its site passes a check.",
    paste: "Paste its site",
  },
  live: { text: "Used, once its own source counts a user.", paste: null },
  used: { text: "Paid, once a live payment is recorded.", paste: null },
  paid: null,
};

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
  onRename: (name: string) => Promise<boolean>;
}) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(name);
  const [saving, setSaving] = useState(false);

  const finish = async () => {
    const next = value.trim();
    if (!next || next === name) {
      setValue(name);
      setEditing(false);
      return;
    }
    setSaving(true);
    const saved = await onRename(next);
    setSaving(false);
    if (saved) {
      setEditing(false);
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
          setEditing(true);
        }}
      >
        {name}
        <PenLine aria-hidden="true" />
      </Button>
    );
  }
  return (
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
      onBlur={() => void finish()}
      onKeyDown={(event) => {
        if (event.key === "Enter") {
          event.preventDefault();
          void finish();
        } else if (event.key === "Escape") {
          // Escape leaves the name, not the sheet it sits in.
          event.stopPropagation();
          setValue(name);
          setEditing(false);
        }
      }}
    />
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
    next: NEXT[project.stage],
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
