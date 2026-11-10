"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import { PageShell } from "@/components/ui/Surface";
import type { OpenExchange } from "@/exchanges/contracts";
import type { PaperKind } from "@/papers/contracts";
import type { PendingQuestion } from "@/profile/workspace/contracts";
import {
  homeApi,
  type HomeApi,
  type HomeRead,
} from "@/profile/workspace/homeApi";
import { composeHome } from "@/profile/workspace/homeModel";
import { HomeWall, type Answer } from "@/profile/workspace/HomeWall";
import { useAuthStore } from "@/stores/authStore";
import type { WantsInput } from "@/wants/contracts";

type Load =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; read: HomeRead; nowMs: number };

/** /app: the signed-in person's Home, composed from their Record. */
export function HomeRoute({ api = homeApi }: { api?: HomeApi }) {
  const user = useAuthStore((state) => state.user);
  const [load, setLoad] = useState<Load>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const reload = useCallback(() => setAttempt((count) => count + 1), []);

  useEffect(() => {
    let live = true;
    void api
      .read()
      .then((read) => {
        if (live) {
          setLoad({ status: "ready", read, nowMs: Date.now() });
        }
      })
      .catch(() => {
        if (live) {
          // A failed refresh keeps what is already on screen.
          setLoad((current) =>
            current.status === "ready" ? current : { status: "error" },
          );
        }
      });
    return () => {
      live = false;
    };
  }, [api, attempt]);

  const name = user?.displayName?.trim() || user?.email?.split("@")[0] || "You";
  const model = useMemo(
    () =>
      load.status === "ready"
        ? composeHome({ name, ...load.read, nowMs: load.nowMs })
        : null,
    [load, name],
  );

  const onAnswer = useCallback(
    async (question: PendingQuestion, answer: Answer, note = "") => {
      if (answer === "no" || !question.onYes) {
        return;
      }
      await api.act(question.onYes, { declined: answer === "decline", note });
    },
    [api],
  );
  const onWants = useCallback(
    async (input: WantsInput) => {
      await api.saveWants(input);
      reload();
    },
    [api, reload],
  );
  const onPapers = useCallback(
    async (held: readonly PaperKind[]) => {
      await api.savePapers(held);
      reload();
    },
    [api, reload],
  );
  const onOpen = useCallback(
    async (input: OpenExchange) => {
      const opened = await api.open(input);
      reload();
      return opened;
    },
    [api, reload],
  );

  return (
    <PageShell>
      {model ? (
        <HomeWall
          model={model}
          onAnswer={onAnswer}
          onWants={onWants}
          onOpen={onOpen}
          onPapers={onPapers}
          onAskLink={api.askLink}
        />
      ) : load.status === "error" ? (
        <div role="alert">
          <p>Home couldn’t load.</p>
          <button type="button" onClick={reload}>
            Try again
          </button>
        </div>
      ) : (
        <p aria-busy="true">Reading your record…</p>
      )}
    </PageShell>
  );
}
