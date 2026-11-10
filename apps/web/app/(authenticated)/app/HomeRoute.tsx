"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import { PageShell } from "@/components/ui/Surface";
import type { PendingQuestion } from "@/profile/workspace/contracts";
import {
  homeApi,
  type HomeApi,
  type HomeRead,
} from "@/profile/workspace/homeApi";
import { composeHome } from "@/profile/workspace/homeModel";
import { HomeWall, type Answer } from "@/profile/workspace/HomeWall";
import { useAuthStore } from "@/stores/authStore";

type Load =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; read: HomeRead; nowMs: number };

/** /app: the signed-in builder's Home, composed from their Grid. */
export function HomeRoute({ api = homeApi }: { api?: HomeApi }) {
  const user = useAuthStore((state) => state.user);
  const [load, setLoad] = useState<Load>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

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
          setLoad({ status: "error" });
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
    async (question: PendingQuestion, answer: Answer) => {
      if (answer === "yes" && question.onYes?.kind === "handoff") {
        await api.handOff(question.onYes.repo, question.onYes.problem);
      }
    },
    [api],
  );

  return (
    <PageShell>
      {model ? (
        <HomeWall model={model} onAnswer={onAnswer} />
      ) : load.status === "error" ? (
        <div role="alert">
          <p>Home couldn’t load your projects.</p>
          <button
            type="button"
            onClick={() => setAttempt((count) => count + 1)}
          >
            Try again
          </button>
        </div>
      ) : (
        <p aria-busy="true">Reading your projects…</p>
      )}
    </PageShell>
  );
}
