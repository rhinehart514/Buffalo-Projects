"use client";

import { useCallback, useEffect, useState } from "react";
import { z } from "zod";

import add from "./AddProject.module.css";

import { Button } from "@/components/ui/Button";
import { clientRequest, ClientRequestError } from "@/lib/http/clientRequest";
import type { ImportedProject } from "@/projectImport/github";
import {
  choiceFor,
  importStateSchema,
  type ImportState,
} from "@/projectImport/model";
import { projectName } from "@/projectImport/statements";

const loadedSchema = z.object({
  connected: z.boolean(),
  state: importStateSchema.nullable(),
});
const connectSchema = z.object({ url: z.string().url() });

type Loaded = z.infer<typeof loadedSchema>;

/**
 * New project's GitHub choice: connect once, then add any repository as a
 * project with one press. What was /app/import, inside the sheet. GitHub
 * sends the person back to /app/import, which lands here with ?github=.
 */
export function AddFromGitHub({ onAdded }: { onAdded: () => void }) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setLoaded(
        loadedSchema.parse(await clientRequest<unknown>("/api/project-import")),
      );
      setProblem(null);
    } catch (failure) {
      setProblem(
        failure instanceof ClientRequestError
          ? failure.message
          : "Couldn’t reach GitHub. Try again.",
      );
    }
  }, []);

  const read = useCallback(async () => {
    setBusy("Reading your repositories");
    try {
      await clientRequest("/api/project-import/run", { method: "POST" });
      await load();
    } catch (failure) {
      setProblem(
        failure instanceof ClientRequestError
          ? failure.message
          : "GitHub didn’t answer. Try again.",
      );
    } finally {
      setBusy(null);
    }
  }, [load]);

  useEffect(() => {
    void load();
  }, [load]);

  // Back from GitHub with a fresh connection and nothing read yet: read now.
  useEffect(() => {
    if (loaded?.connected && !loaded.state && busy === null) {
      const params = new URLSearchParams(window.location.search);
      if (params.get("github") === "connected") {
        params.delete("github");
        window.history.replaceState(null, "", `/app?${params.toString()}`);
        void read();
      }
    }
  }, [loaded, read, busy]);

  async function connect() {
    setBusy("Opening GitHub");
    try {
      const { url } = connectSchema.parse(
        await clientRequest<unknown>("/api/project-import/github/connect"),
      );
      window.location.assign(url);
    } catch (failure) {
      setBusy(null);
      setProblem(
        failure instanceof ClientRequestError
          ? failure.message
          : "GitHub isn’t available. Try again.",
      );
    }
  }

  async function show(state: ImportState, repo: ImportedProject) {
    setBusy(repo.fullName);
    try {
      await clientRequest("/api/project-import", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          repo: repo.fullName,
          choice: { ...choiceFor(state, repo), show: true },
        }),
      });
      await load();
      onAdded();
    } catch (failure) {
      setProblem(
        failure instanceof ClientRequestError
          ? failure.message
          : "That didn’t add. Try again.",
      );
    } finally {
      setBusy(null);
    }
  }

  if (!loaded) {
    return (
      <p className={add["note"]} role="status">
        {problem ?? "Checking GitHub…"}
      </p>
    );
  }
  if (!loaded.connected) {
    return (
      <div className={add["connect"]}>
        <p className={add["note"]}>
          Connect GitHub once and add any repository as a project. Only you see
          what you add until you share it.
        </p>
        <Button
          variant="move"
          working={busy ?? undefined}
          onClick={() => void connect()}
        >
          Connect GitHub
        </Button>
        {problem ? (
          <p className={add["note"]} role="alert">
            {problem}
          </p>
        ) : null}
      </div>
    );
  }
  const { state } = loaded;
  const repos = state ? state.projects : [];
  return (
    <div>
      {repos.length === 0 ? (
        <p className={add["note"]}>
          {state ? "No repositories came back from GitHub." : null}{" "}
          <Button
            variant="move-quiet"
            size="sm"
            working={busy === "Reading your repositories" ? busy : undefined}
            onClick={() => void read()}
          >
            Read my repositories
          </Button>
        </p>
      ) : (
        <ul className={add["repos"]} aria-label="Your repositories">
          {repos.map((repo) => {
            const shown = state ? choiceFor(state, repo).show : false;
            return (
              <li key={repo.fullName}>
                <span>
                  <b>{state ? projectName(state, repo) : repo.name}</b>
                  <span>{repo.fullName}</span>
                </span>
                {shown ? (
                  <span className={add["note"]}>Added</span>
                ) : (
                  <Button
                    variant="move-quiet"
                    size="sm"
                    working={busy === repo.fullName ? "Adding" : undefined}
                    disabled={busy !== null}
                    onClick={() => state && void show(state, repo)}
                  >
                    Add
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {problem ? (
        <p className={add["note"]} role="alert">
          {problem}
        </p>
      ) : null}
    </div>
  );
}
