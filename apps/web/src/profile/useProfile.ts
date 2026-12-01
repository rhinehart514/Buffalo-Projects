"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
} from "react";

import type { PendingQuestion } from "./contracts";
import { rememberedLink, rememberLink } from "./linkMemory";
import { uploadProjectPicture } from "./pictureUpload";
import {
  profileApi,
  type HandOff,
  type HandOffMany,
  type ProfileApi,
} from "./profileApi";
import { profileStoreFor, type ProfileSnapshot } from "./profileStore";
import {
  ANYONE,
  composeTable,
  type CallRow,
  type ProjectRow,
  type TableModel,
  WORK_ROW,
} from "./tableModel";

import type { BackgroundInput } from "@/background/contracts";
import type { OpenExchange } from "@/exchanges/contracts";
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
  /**
   * Note that the person is going to an event, and which project they bring.
   * Given what they said before, that is taken back first: the project changes.
   * Resolves with a way to put things as they were.
   */
  readonly bring: (
    to: NonNullable<CallRow["bring"]>,
    projectId: string | null,
    before?: NonNullable<CallRow["going"]>,
  ) => Promise<() => Promise<void>>;
  /**
   * Take back that the person is going. The note is withdrawn, so the event is
   * as it was before they said anything. Resolves with a way to say it again.
   */
  readonly unbring: (
    to: NonNullable<CallRow["bring"]>,
    before: NonNullable<CallRow["going"]>,
  ) => Promise<() => Promise<void>>;
  /** Add something you made by its address. Rejects with why it couldn't be read. */
  readonly addLink: (url: string) => Promise<{
    id: string;
    name: string;
    /** True when the address was already one of the person's projects. */
    existing?: boolean | undefined;
    /** The page hid behind a wall: ask the person what it's called. */
    walled?: boolean | undefined;
  }>;
  /** Keep the lines of a pasted resume; the calls re-read from them. */
  readonly saveBackground: (input: BackgroundInput) => Promise<void>;
  /** Add something by its name: an idea, or a shop whose page can't be read. */
  readonly addNamed: (input: {
    name: string;
    line?: string | undefined;
    address?: string | undefined;
  }) => Promise<{ id: string; name: string; existing?: boolean | undefined }>;
  /** Name a project in the owner's own words, with an optional one line. */
  readonly rename: (
    projectId: string,
    naming: { title: string; description?: string | undefined },
  ) => Promise<void>;
  /**
   * Remove one of the person's projects: its asks are withdrawn, credit
   * requests still waiting are taken back, and the project goes.
   */
  readonly remove: (row: ProjectRow) => Promise<void>;
  /** Put up a picture for a project, shown instead of the one its page offers. */
  readonly setPicture: (row: ProjectRow, file: File) => Promise<void>;
  readonly setEmails: (on: boolean) => Promise<void>;
  /** Hand a fix or a check to the team's own agent; the cell shows it queued. */
  readonly handOff: (input: HandOff) => Promise<void>;
  /** The same check on several projects at once. Resolves with how many were queued. */
  readonly handOffMany: (input: HandOffMany) => Promise<number>;
  /** Suggest one public project for the next This Week in Buffalo. */
  readonly suggestThisWeek: (row: ProjectRow) => Promise<void>;
}

export type Profile =
  | {
      readonly status: "loading" | "error" | "no-profile";
      readonly reload: () => void;
      /** Read again now. */
      readonly retry: () => void;
      /** One line for what failed, when something did. */
      readonly problem: string | null;
    }
  | {
      readonly status: "ready";
      readonly model: TableModel;
      readonly actions: ProfileActions;
      readonly reload: () => void;
      /** Read again now. */
      readonly retry: () => void;
      /** Set when the latest refresh failed; the model is the last good one. */
      readonly problem: string | null;
    };

/** Before anything has been read, on the server and in the first paint. */
const LOADING: ProfileSnapshot = { status: "loading", problem: null };

/**
 * Everything the profile screens read and do. The read is kept once for the
 * tab (see profileStore.ts): every screen draws from the same one, and a
 * write asks for one fresh read behind it.
 */
export function useProfile(api: ProfileApi = profileApi): Profile {
  const user = useAuthStore((state) => state.user);
  const store = useMemo(
    () => profileStoreFor(api, user?.uid ?? ""),
    [api, user?.uid],
  );
  const load = useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    () => LOADING,
  );
  const reload = store.invalidate;
  const retry = store.refresh;

  // Nothing yet: read. A screen opened later finds the read already there.
  useEffect(() => {
    store.ensure();
  }, [store]);

  // Someone may have opened a link while the tab was away: read again on
  // return, if it has been a while.
  useEffect(() => {
    function onVisible() {
      if (document.visibilityState === "visible") {
        store.refreshIfStale();
      }
    }
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [store]);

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
  const change = store.change;

  const name = user?.displayName?.trim() || user?.email?.split("@")[0] || "You";
  const read = load.status === "ready" ? load.read : null;
  const nowMs = load.status === "ready" ? load.nowMs : 0;
  const model = useMemo(
    () => (read ? composeTable({ name, ...read, nowMs }) : null),
    [read, nowMs, name],
  );
  // "I'm going", with the project brought or none: the one exchange that says so.
  const sayGoing = useCallback(
    async (to: NonNullable<CallRow["bring"]>, projectId: string | null) =>
      (
        await api.open({
          kind: "application",
          subject: to.event,
          with: { kind: "organization", name: to.host },
          about: projectId ? { projectId } : undefined,
          sent: true,
        })
      ).exchangeId,
    [api],
  );
  const actions = useMemo<ProfileActions>(
    () => ({
      async answer(question, answer, note = "") {
        const action = question.onYes;
        if (answer !== "no" && action) {
          await api.act(action, {
            declined: answer === "decline",
            note,
          });
          // It is made and can't be taken back: show the question as answered
          // now, and let the next read confirm it.
          const did =
            action.kind === "reply"
              ? answer === "decline"
                ? "declined"
                : "answered"
              : action.kind === "move"
                ? action.did
                : null;
          if (action.kind !== "handoff" && action.kind !== "seen" && did) {
            const { exchangeId } = action;
            const at = new Date().toISOString();
            change((read) => ({
              ...read,
              exchanges: read.exchanges.map((exchange) =>
                exchange.id === exchangeId
                  ? {
                      ...exchange,
                      moves: [
                        ...exchange.moves,
                        {
                          at,
                          by: "you" as const,
                          did,
                          via: "owner" as const,
                          note: note.trim() || undefined,
                        },
                      ],
                    }
                  : exchange,
              ),
            }));
          }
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
        if (projectId.startsWith(WORK_ROW)) {
          // No Grid entry: the Project itself says who can see it. A team
          // level is private to anyone outside the team.
          try {
            await api.setWorkPrivacy(
              projectId.slice(WORK_ROW.length),
              level === "team" ? "private" : level,
            );
          } finally {
            reload();
          }
          return;
        }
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
          reload();
        }
        // The address made before is the address again: no new link, no
        // round trip, and nothing is recorded as sent.
        if (row.linkShareId) {
          const kept = rememberedLink(row.linkShareId);
          if (kept) {
            return kept;
          }
          const url = await api.link(row.linkShareId);
          rememberLink(row.linkShareId, url);
          return url;
        }
        // Only the first copy makes one.
        const { url, exchangeId } = await api.open({
          kind: "share",
          subject: row.name,
          with: { kind: "person", name: ANYONE },
          about: { projectId: row.projectId },
          sent: true,
        });
        if (!url) {
          throw new Error("No link was made.");
        }
        rememberLink(exchangeId, url);
        reload();
        return url;
      },
      seen(exchangeIds) {
        if (exchangeIds.length === 0) {
          return;
        }
        const at = new Date().toISOString();
        const looked = new Set(exchangeIds);
        change((read) => ({
          ...read,
          exchanges: read.exchanges.map((exchange) =>
            looked.has(exchange.id) ? { ...exchange, seenAt: at } : exchange,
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
      async bring(to, projectId, before) {
        if (before) {
          await api.act({
            kind: "move",
            exchangeId: before.exchangeId,
            did: "withdrawn",
          });
        }
        const said = await sayGoing(to, projectId);
        reload();
        return async () => {
          await api.act({
            kind: "move",
            exchangeId: said,
            did: "withdrawn",
          });
          if (before) {
            await sayGoing(to, before.projectId);
          }
          reload();
        };
      },
      async unbring(to, before) {
        await api.act({
          kind: "move",
          exchangeId: before.exchangeId,
          did: "withdrawn",
        });
        reload();
        return async () => {
          await sayGoing(to, before.projectId);
          reload();
        };
      },
      async addLink(url) {
        const added = await api.addLink(url);
        reload();
        return added;
      },
      async saveBackground(input) {
        await api.saveBackground(input);
        reload();
      },
      async addNamed(input) {
        const added = await api.addNamed(input);
        reload();
        return added;
      },
      async remove(row) {
        try {
          if (row.workProjectId) {
            await api.removeProject(row.workProjectId);
          } else {
            // Added by address but never given a Project: only its entry.
            await api.removeLink(row.id);
          }
        } finally {
          // Whatever was done is shown, and a refusal leaves it in place.
          reload();
        }
      },
      async rename(projectId, naming) {
        await api.rename(projectId, naming);
        reload();
      },
      async handOff(input) {
        await api.handOff(input);
        reload();
      },
      async handOffMany(input) {
        try {
          return (await api.handOffMany(input)).queued;
        } finally {
          reload();
        }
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
    [api, change, reload, sayGoing],
  );

  return model && load.status === "ready"
    ? { status: "ready", model, actions, reload, retry, problem: load.problem }
    : {
        status: load.status === "ready" ? "loading" : load.status,
        reload,
        retry,
        problem: load.problem,
      };
}
