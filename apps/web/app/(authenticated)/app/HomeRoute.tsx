"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import { PageShell } from "@/components/ui/Surface";
import { builderProfileStartPath } from "@/lib/builderProfileGuard";
import { ClientRequestError } from "@/lib/http/clientRequest";
import {
  homeApi,
  type HomeApi,
  type HomeRead,
} from "@/profile/workspace/homeApi";
import {
  ProjectTable,
  TableState,
  type TableActions,
} from "@/profile/workspace/ProjectTable";
import { composeTable } from "@/profile/workspace/tableModel";
import { useAuthStore } from "@/stores/authStore";

type Load =
  | { status: "loading" }
  | { status: "error" }
  /** Signed in, but the account has no builder profile to hang a table on. */
  | { status: "no-profile" }
  | { status: "ready"; read: HomeRead; nowMs: number };

/** /app: the signed-in person's Home, one table composed from their Record. */
export function HomeRoute({ api = homeApi }: { api?: HomeApi }) {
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
      ) : (
        <TableState
          failed={load.status === "error"}
          profileHref={
            load.status === "no-profile"
              ? builderProfileStartPath("/app")
              : undefined
          }
          onRetry={reload}
        />
      )}
    </PageShell>
  );
}
