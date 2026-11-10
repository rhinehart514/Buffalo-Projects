"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import { PageShell } from "@/components/ui/Surface";
import {
  homeApi,
  type HomeApi,
  type HomeRead,
} from "@/profile/workspace/homeApi";
import {
  ProjectTable,
  type TableActions,
} from "@/profile/workspace/ProjectTable";
import { composeTable } from "@/profile/workspace/tableModel";
import { useAuthStore } from "@/stores/authStore";

type Load =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; read: HomeRead; nowMs: number };

/** /app: the signed-in person's Home, one table composed from their Record. */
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
        ? composeTable({ name, ...load.read, nowMs: load.nowMs })
        : null,
    [load, name],
  );

  const actions = useMemo<TableActions>(
    () => ({
      async onAnswer(question, answer, note = "") {
        if (answer !== "no" && question.onYes) {
          await api.act(question.onYes, {
            declined: answer === "decline",
            note,
          });
        }
        reload();
      },
      async onWants(input) {
        await api.saveWants(input);
        reload();
      },
      async onOpen(input) {
        const opened = await api.open(input);
        reload();
        return opened;
      },
      async onPapers(held) {
        await api.savePapers(held);
        reload();
      },
      onLink: api.link,
      onAskLink: api.askLink,
    }),
    [api, reload],
  );

  return (
    <PageShell>
      {model ? (
        <ProjectTable model={model} actions={actions} />
      ) : load.status === "error" ? (
        <div role="alert" style={{ display: "grid", gap: 12, maxWidth: 420 }}>
          <p style={{ fontSize: 20 }}>Your table couldn’t load.</p>
          <p>
            Check your connection and try again. If it keeps happening, your
            account may not be finished setting up.
          </p>
          <button
            type="button"
            onClick={reload}
            style={{ justifySelf: "start", minHeight: 44, fontWeight: 500 }}
          >
            Try again
          </button>
        </div>
      ) : (
        <p aria-busy="true">Reading your record…</p>
      )}
    </PageShell>
  );
}
