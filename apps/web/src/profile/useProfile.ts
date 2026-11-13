"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { PendingQuestion } from "./contracts";
import { uploadProjectPicture } from "./pictureUpload";
import {
  profileApi,
  type HandOff,
  type ProfileApi,
  type ProfileRead,
} from "./profileApi";
import {
  ANYONE,
  composeTable,
  type CallRow,
  type ProjectRow,
  type TableModel,
} from "./tableModel";

import type { OpenExchange } from "@/exchanges/contracts";
import { ClientRequestError } from "@/lib/http/clientRequest";
import {
  NO_PAPERS,
  replaceHeld,
  withPaper,
  type HeldChange,
  type PaperKind,
} from "@/papers/contracts";
import { atLevel, type SharingLevel } from "@/projectImport/model";
import { useAuthStore } from "@/stores/authStore";
import type { WantsInput } from "@/wants/contracts";

export type Answer = "yes" | "no" | "decline";

export interface ProfileActions {
  /** Resolves when the answer has been acted on; rejects to keep the question. */
  readonly answer: (
    question: PendingQuestion,
    answer: Answer,
    note?: string,
  ) => Promise<void>;
  readonly saveWants: (input: WantsInput) => Promise<void>;
  /**
   * Share one project with one person. Returns the link to hand them, and a
   * way to take it back: the link stops opening and the project goes back to
   * the level it was at.
   */
  readonly send: (input: {
    readonly row: ProjectRow;
    readonly to: string;
    /** Their GitHub login, when the sender knows it. */
    readonly github?: string | undefined;
    readonly note: string;
  }) => Promise<{ url: string; undo: () => Promise<void> }>;
  /**
   * Let one project out as far as a level, with the people named as on it.
   * The table shows the change at once; the next read confirms it or puts it
   * back, and a refusal rejects.
   */
  readonly share: (
    projectId: string,
    level: SharingLevel,
    team: readonly string[],
  ) => Promise<void>;
  /** Write an agreement with someone. Returns the link to hand them. */
  readonly agree: (input: OpenExchange) => Promise<string>;
  /**
   * Say whether you hold one paper, and until when. The table shows it at
   * once; the next read confirms it or puts it back, and a refusal rejects.
   */
  readonly hold: (kind: PaperKind, change: HeldChange) => Promise<void>;
  /** A fresh link to hand to the other side of one exchange. */
  readonly link: (exchangeId: string) => Promise<string>;
  /**
   * The link anyone can open one project from. A project kept private or to a
   * team is let out as far as "link only" first, because a link that doesn't
   * open is no link.
   */
  readonly copyLink: (row: ProjectRow) => Promise<string>;
  /** The person has looked at this news. Nothing is asked of them for it. */
  readonly seen: (exchangeIds: readonly string[]) => void;
  /** Take a shared project back from one person: their link stops opening. */
  readonly takeBack: (exchangeId: string) => Promise<void>;
  /** Note that the person applied to a role, on the employer's own form. */
  readonly applied: (apply: NonNullable<CallRow["apply"]>) => Promise<void>;
  /** Note that the person is going to an event, and which project they bring. */
  readonly bring: (
    to: NonNullable<CallRow["bring"]>,
    projectId: string | null,
  ) => Promise<void>;
  /** Add something you made by its address. Rejects with why it couldn't be read. */
  readonly addLink: (url: string) => Promise<{ id: string; name: string }>;
  /** Take a project that was added by its address back off the table. */
  readonly removeLink: (id: string) => Promise<void>;
  /** Put up a picture for a project, shown instead of the one its page offers. */
  readonly setPicture: (row: ProjectRow, file: File) => Promise<void>;
  readonly setEmails: (on: boolean) => Promise<void>;
  /** Hand a fix or a check to the team's own agent; the cell shows it queued. */
  readonly handOff: (input: HandOff) => Promise<void>;
  /** Suggest one public project for the next This Week in Buffalo. */
  readonly suggestThisWeek: (row: ProjectRow) => Promise<void>;
}

export type Profile =
  | {
      readonly status: "loading" | "error" | "no-profile";
      readonly reload: () => void;
    }
  | {
      readonly status: "ready";
      readonly model: TableModel;
      readonly actions: ProfileActions;
      readonly reload: () => void;
    };

type Load =
  | { status: "loading" | "error" | "no-profile" }
  | { status: "ready"; read: ProfileRead; nowMs: number };

/**
 * The last read, kept for the life of the tab. Moving between the profile's
 * screens draws from it at once and reads again behind it, so no screen
 * starts from nothing twice.
 */
const kept = new WeakMap<ProfileApi, ProfileRead>();

/** How long a read waits for anything else that is about to ask for one. */
const RELOAD_AFTER_MS = 160;

/** How long a read is trusted before coming back to the tab reads again. */
const STALE_MS = 20_000;

/** Everything the profile screens read and do, loaded once and kept. */
export function useProfile(api: ProfileApi = profileApi): Profile {
  const user = useAuthStore((state) => state.user);
  const [load, setLoad] = useState<Load>(() => {
    const read = kept.get(api);
    return read
      ? { status: "ready", read, nowMs: Date.now() }
      : { status: "loading" };
  });
  const [attempt, setAttempt] = useState(0);
  // Several things finishing together ask for one read, not one each.
  const pending = useRef<number | null>(null);
  const reload = useCallback(() => {
    if (pending.current !== null) {
      window.clearTimeout(pending.current);
    }
    pending.current = window.setTimeout(() => {
      pending.current = null;
      setAttempt((count) => count + 1);
    }, RELOAD_AFTER_MS);
  }, []);
  useEffect(
    () => () => {
      if (pending.current !== null) {
        window.clearTimeout(pending.current);
      }
    },
    [],
  );

  // The papers as last shown, and the save they wait behind: saves go one
  // after another, so the last thing said is what is kept.
  const shownPapers = useRef(NO_PAPERS);
  const saving = useRef<Promise<unknown>>(Promise.resolve());
  const saves = useRef(0);
  useEffect(() => {
    if (load.status === "ready") {
      shownPapers.current = load.read.papers;
    }
  }, [load]);

  /** Show a change now. The next read confirms or replaces it. */
  const change = useCallback(
    (to: (read: ProfileRead) => ProfileRead) => {
      setLoad((current) => {
        if (current.status !== "ready") {
          return current;
        }
        const read = to(current.read);
        kept.set(api, read);
        return { ...current, read };
      });
    },
    [api],
  );

  useEffect(() => {
    let live = true;
    void (async () => {
      try {
        const read = await api.read();
        if (live) {
          kept.set(api, read);
          setLoad({ status: "ready", read, nowMs: Date.now() });
        }
      } catch (problem) {
        if (!live) {
          return;
        }
        // The owner routes refuse an account with no builder profile. The
        // shell only lets such an account this far when it stewards something.
        const noProfile =
          problem instanceof ClientRequestError && problem.status === 401;
        // A failed refresh keeps what is already on screen.
        setLoad((current) =>
          current.status === "ready"
            ? current
            : { status: noProfile ? "no-profile" : "error" },
        );
      }
    })();
    return () => {
      live = false;
    };
  }, [api, attempt]);

  // Someone may have opened a link while the tab was away: read again on return.
  useEffect(() => {
    let last = Date.now();
    function onVisible() {
      if (
        document.visibilityState === "visible" &&
        Date.now() - last > STALE_MS
      ) {
        last = Date.now();
        reload();
      }
    }
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [reload]);

  const name = user?.displayName?.trim() || user?.email?.split("@")[0] || "You";
  const model = useMemo(
    () =>
      load.status === "ready"
        ? composeTable({ name, ...load.read, nowMs: load.nowMs })
        : null,
    [load, name],
  );
  const actions = useMemo<ProfileActions>(
    () => ({
      async answer(question, answer, note = "") {
        if (answer !== "no" && question.onYes) {
          await api.act(question.onYes, {
            declined: answer === "decline",
            note,
          });
        }
        reload();
      },
      async saveWants(input) {
        await api.saveWants(input);
        reload();
      },
      async send(input) {
        const { row } = input;
        if (!row.projectId) {
          throw new Error("Only a project can be sent.");
        }
        // Sending lets it out: a private project becomes link only, and on a
        // team project the person is named as on it, or their link won't open.
        const letOut =
          row.sharing.level === "private" || row.sharing.level === "team";
        if (letOut) {
          await api.setSharing(
            row.projectId,
            row.sharing.level === "private" ? "link" : "team",
            row.sharing.level === "team"
              ? [...new Set([...row.sharing.named, input.to])]
              : row.sharing.named,
          );
        }
        const projectId = row.projectId;
        const { url, exchangeId } = await api.open({
          kind: "share",
          subject: row.name,
          with: { kind: "person", name: input.to, github: input.github },
          about: { projectId },
          note: input.note || undefined,
          sent: true,
        });
        reload();
        if (!url) {
          throw new Error("No link was made.");
        }
        return {
          url,
          // The server keeps a withdrawn share, so this is the truth of it:
          // the link no longer opens. Nothing was emailed; the only copy out
          // in the world is the link already on the clipboard.
          async undo() {
            await api.act({ kind: "move", exchangeId, did: "withdrawn" });
            if (letOut) {
              await api.setSharing(
                projectId,
                row.sharing.level,
                row.sharing.named,
              );
            }
            reload();
          },
        };
      },
      async share(projectId, level, team) {
        change((read) =>
          read.state
            ? {
                ...read,
                state: {
                  ...read.state,
                  choices: {
                    ...read.state.choices,
                    [projectId]: atLevel(
                      {
                        ...read.state.choices[projectId],
                        show: true,
                        team: [...team],
                      },
                      level,
                    ),
                  },
                },
              }
            : read,
        );
        try {
          await api.setSharing(projectId, level, team);
        } finally {
          // Either way the next read is the truth: it confirms or puts it back.
          reload();
        }
      },
      async agree(input) {
        const { url } = await api.open(input);
        reload();
        if (!url) {
          throw new Error("No link was made.");
        }
        return url;
      },
      async hold(kind, to) {
        const held = withPaper(shownPapers.current, kind, to);
        const shown = replaceHeld(
          shownPapers.current,
          held,
          new Date().toISOString(),
        );
        shownPapers.current = shown;
        change((read) => ({ ...read, papers: shown }));
        const mine = ++saves.current;
        const save = saving.current.then(() => api.savePapers(held));
        saving.current = save.catch(() => undefined);
        try {
          await save;
        } finally {
          // A read now would put back a change that is still on its way.
          if (mine === saves.current) {
            reload();
          }
        }
      },
      link: api.link,
      async copyLink(row) {
        if (!row.projectId) {
          throw new Error("Only a project has a link.");
        }
        // A link for anyone can't open a project kept private or to a team.
        if (row.sharing.level === "private" || row.sharing.level === "team") {
          await api.setSharing(row.projectId, "link", row.sharing.named);
        }
        if (row.linkShareId) {
          const url = await api.link(row.linkShareId);
          reload();
          return url;
        }
        const { url } = await api.open({
          kind: "share",
          subject: row.name,
          with: { kind: "person", name: ANYONE },
          about: { projectId: row.projectId },
          sent: true,
        });
        reload();
        if (!url) {
          throw new Error("No link was made.");
        }
        return url;
      },
      seen(exchangeIds) {
        if (exchangeIds.length === 0) {
          return;
        }
        const at = new Date().toISOString();
        change((read) => ({
          ...read,
          exchanges: read.exchanges.map((exchange) =>
            exchangeIds.includes(exchange.id)
              ? { ...exchange, seenAt: at }
              : exchange,
          ),
        }));
        for (const exchangeId of exchangeIds) {
          // A look that fails to save is only news shown once more.
          void api.act({ kind: "seen", exchangeId }).catch(() => undefined);
        }
      },
      async takeBack(exchangeId) {
        await api.act({ kind: "move", exchangeId, did: "withdrawn" });
        reload();
      },
      async bring(to, projectId) {
        await api.open({
          kind: "application",
          subject: to.event,
          with: { kind: "organization", name: to.host },
          about: projectId ? { projectId } : undefined,
          sent: true,
        });
        reload();
      },
      async addLink(url) {
        const added = await api.addLink(url);
        reload();
        return added;
      },
      async removeLink(id) {
        await api.removeLink(id);
        reload();
      },
      async handOff(input) {
        await api.handOff(input);
        reload();
      },
      async suggestThisWeek(row) {
        if (!row.projectId) {
          throw new Error("Only a project can be suggested.");
        }
        await api.suggestThisWeek(row.projectId);
      },
      async setPicture(row, file) {
        if (!row.projectId) {
          throw new Error("Only a project has a picture.");
        }
        await api.setPicture(
          row.projectId,
          await uploadProjectPicture(row.projectId, file),
        );
        reload();
      },
      async setEmails(on) {
        change((read) => ({ ...read, emails: on }));
        try {
          await api.setEmails(on);
        } finally {
          reload();
        }
      },
      async applied(apply) {
        await api.open({
          kind: "application",
          subject: apply.role,
          with: { kind: "organization", name: apply.employer },
          sent: true,
        });
        reload();
      },
    }),
    [api, change, reload],
  );

  return model && load.status === "ready"
    ? { status: "ready", model, actions, reload }
    : { status: load.status === "ready" ? "loading" : load.status, reload };
}
