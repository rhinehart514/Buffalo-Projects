"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import type { PendingQuestion } from "./contracts";
import { homeApi, type HomeApi, type HomeRead } from "./homeApi";
import {
  ANYONE,
  composeTable,
  type ProjectRow,
  type TableModel,
} from "./tableModel";

import { ClientRequestError } from "@/lib/http/clientRequest";
import type { SharingLevel } from "@/projectImport/model";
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
  /** Share one project with one person. Returns the link to hand them. */
  readonly send: (input: {
    readonly row: ProjectRow;
    readonly to: string;
    /** Their GitHub login, when the sender knows it. */
    readonly github?: string | undefined;
    readonly note: string;
  }) => Promise<string>;
  /** Let one project out as far as a level, with the people named as on it. */
  readonly share: (
    projectId: string,
    level: SharingLevel,
    team: readonly string[],
  ) => Promise<void>;
  /** A fresh link to hand to the other side of one exchange. */
  readonly link: (exchangeId: string) => Promise<string>;
  /**
   * The link anyone can open one project from. A private project is let out
   * as far as "link only" first, because a link nobody can open is no link.
   */
  readonly copyLink: (row: ProjectRow) => Promise<string>;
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
  | { status: "ready"; read: HomeRead; nowMs: number };

/** Everything the profile screens read and do, loaded once per screen. */
export function useProfile(api: HomeApi = homeApi): Profile {
  const user = useAuthStore((state) => state.user);
  const [load, setLoad] = useState<Load>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const reload = useCallback(() => setAttempt((count) => count + 1), []);

  useEffect(() => {
    let live = true;
    void (async () => {
      try {
        const read = await api.read();
        if (live) {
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
        if (row.sharing.level === "private" || row.sharing.level === "team") {
          await api.setSharing(
            row.projectId,
            row.sharing.level === "private" ? "link" : "team",
            row.sharing.level === "team"
              ? [...new Set([...row.sharing.named, input.to])]
              : row.sharing.named,
          );
        }
        const { url } = await api.open({
          kind: "share",
          subject: row.name,
          with: { kind: "person", name: input.to, github: input.github },
          about: { projectId: row.projectId },
          note: input.note || undefined,
          sent: true,
        });
        reload();
        if (!url) {
          throw new Error("No link was made.");
        }
        return url;
      },
      async share(projectId, level, team) {
        await api.setSharing(projectId, level, team);
        reload();
      },
      link: api.link,
      async copyLink(row) {
        if (!row.projectId) {
          throw new Error("Only a project has a link.");
        }
        if (row.sharing.level === "private") {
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
    }),
    [api, reload],
  );

  return model && load.status === "ready"
    ? { status: "ready", model, actions, reload }
    : { status: load.status === "ready" ? "loading" : load.status, reload };
}
