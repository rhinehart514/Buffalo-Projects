"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import type { PendingQuestion } from "./contracts";
import { homeApi, type HomeApi, type HomeRead } from "./homeApi";
import { composeTable, type TableModel } from "./tableModel";

import { ClientRequestError } from "@/lib/http/clientRequest";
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
    readonly projectId: string;
    readonly projectName: string;
    readonly to: string;
    readonly note: string;
  }) => Promise<string>;
  /** A fresh link to hand to the other side of one exchange. */
  readonly link: (exchangeId: string) => Promise<string>;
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
        const { url } = await api.open({
          kind: "share",
          subject: input.projectName,
          with: { kind: "person", name: input.to },
          about: { projectId: input.projectId },
          note: input.note || undefined,
          sent: true,
        });
        reload();
        if (!url) {
          throw new Error("No link was made.");
        }
        return url;
      },
      link: api.link,
    }),
    [api, reload],
  );

  return model && load.status === "ready"
    ? { status: "ready", model, actions, reload }
    : { status: load.status === "ready" ? "loading" : load.status, reload };
}
