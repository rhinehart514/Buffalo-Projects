/**
 * Say - the one feedback channel. Anything that just happened is said here,
 * once, from anywhere (a component, an effect, a plain client module).
 *
 * Every message says whether it can be taken back: it carries `undo`, or it
 * says `irreversible: true` on purpose. There is no third way to call it.
 *
 * Two looks share the channel, as they did before it was one:
 * - `capsule` (the default): the dark capsule at the foot of a profile
 *   screen, with Undo. Shown by the `SayCapsule` the profile shell mounts.
 * - `toast`: the quiet corner toast the rest of the site uses, with a toned
 *   leading icon, an optional second line and one optional move. Shown by
 *   the `SayToaster` the surface providers mount.
 * A message is shown only where its look's host is mounted.
 */

import { createElement, type CSSProperties } from "react";
import { toast, type ExternalToast } from "sonner";

import { UndoCountdown } from "./UndoCountdown";

/** How long a message holds. */
export const SAID_FOR_MS = 4200;
/** An offer to undo, or a failure, stays long enough to reach. */
export const UNDO_FOR_MS = 20_000;

export type SayLook = "capsule" | "toast";
/** The toast look's leading icon: done, failed, or a plain note. */
export type SayTone = "done" | "failed" | "note";

interface SaidText {
  readonly text: string;
  /** Which look says it. The capsule unless it is the corner toast. */
  readonly look?: SayLook | undefined;
  /** Toast look: the tone of its leading icon. */
  readonly tone?: SayTone | undefined;
  /** Toast look: a second, quieter line. */
  readonly detail?: string | undefined;
  /** Toast look: one move to make from it ("Manage"). */
  readonly action?: { label: string; onClick: () => void } | undefined;
  /** A failure: stays as long as an undo does, with a way to dismiss it. */
  readonly keep?: boolean | undefined;
  /**
   * The Undo window closed without Undo: its time ran out or it was
   * dismissed. Where a change waits on its Undo (a delete), it goes now.
   */
  readonly gone?: (() => void) | undefined;
  /** Toast look with undo: count the seconds left to undo down on the toast. */
  readonly countdown?: boolean | undefined;
}

export type Said = SaidText &
  (
    | {
        /** Puts back what was just done. Offered for a while. */
        readonly undo: () => void;
        readonly irreversible?: never;
      }
    | {
        /** Nothing here can be taken back, and that is meant. */
        readonly irreversible: true;
        readonly undo?: never;
      }
  );

type Hearer = (said: Said) => void;

const capsules = new Set<Hearer>();

/** Mount point for the capsule look: hear what is said while mounted. */
export function hearCapsule(hearer: Hearer): () => void {
  capsules.add(hearer);
  return () => {
    capsules.delete(hearer);
  };
}

function toastOptions(said: Said): ExternalToast | null {
  const action =
    said.action ??
    (said.undo ? { label: "Undo", onClick: said.undo } : undefined);
  const options: ExternalToast = {};
  if (said.undo && !said.countdown) {
    // Its time runs out along its foot (globals.css), so Undo's window shows;
    // a toast that counts its seconds in words shows it once, not twice.
    options.className = "said-undo";
    options.style = { "--said-for": `${UNDO_FOR_MS}ms` } as CSSProperties;
  }
  if (said.gone) {
    options.onAutoClose = said.gone;
    options.onDismiss = said.gone;
  }
  if (said.detail) {
    options.description = said.detail;
  }
  if (action) {
    options.action = action;
  }
  if (said.keep || said.undo) {
    options.duration = UNDO_FOR_MS;
  }
  return Object.keys(options).length > 0 ? options : null;
}

function sayAsToast(said: Said) {
  const show =
    said.tone === "done"
      ? toast.success
      : said.tone === "failed"
        ? toast.error
        : said.tone === "note"
          ? toast.info
          : toast;
  const options = toastOptions(said);
  if (options && said.undo && said.countdown) {
    // The countdown, not sonner's timer (which pauses on hover), ends it.
    const id = `say-${Date.now()}-${Math.random()}`;
    const until = Date.now() + UNDO_FOR_MS;
    show(said.text, {
      ...options,
      id,
      duration: Number.POSITIVE_INFINITY,
      description: createElement(UndoCountdown, {
        until,
        onDone: () => toast.dismiss(id),
      }),
    });
    return;
  }
  if (options) {
    show(said.text, options);
  } else {
    show(said.text);
  }
}

/** Say what just happened. */
export function say(said: Said): void {
  if (said.look === "toast") {
    sayAsToast(said);
    return;
  }
  for (const hearer of capsules) {
    hearer(said);
  }
}

/** Something they asked for didn't happen, said in a toast. */
export function sayFailed(text: string): void {
  say({ look: "toast", tone: "failed", text, irreversible: true });
}
