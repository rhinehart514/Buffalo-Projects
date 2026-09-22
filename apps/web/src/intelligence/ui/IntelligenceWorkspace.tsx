"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { z } from "zod";

import type { DiscoveryInput } from "../contracts";
import {
  workspaceSchema,
  workspaceViewSchema,
  type SavedIntent,
  type WorkspaceView,
} from "../workspaceContracts";

import { ConfirmButton } from "./ConfirmButton";
import { DiscoverySearch } from "./DiscoverySearch";
import "./intelligence.css";

import { buildingRequest } from "@/building/ui/client";
import { useAuthStore } from "@/stores/authStore";

const acknowledgement = z.object({});
const commandResponse = z.object({ workspace: workspaceSchema });
function IntentEditor({
  intent,
  busy,
  save,
  close,
}: {
  intent: SavedIntent;
  busy: boolean;
  save: (request: string) => Promise<void>;
  close: () => void;
}) {
  const [request, setRequest] = useState(intent.request);
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void save(request);
      }}
      className="intel-editor"
    >
      <label className="intel-field">
        <span>Edit this intention</span>
        <textarea
          value={request}
          onChange={(event) => setRequest(event.target.value)}
          minLength={2}
          maxLength={1000}
          required
        />
      </label>
      <div className="intel-actions">
        <button disabled={busy} type="submit">
          Save changes
        </button>
        <button disabled={busy} type="button" onClick={close}>
          Cancel
        </button>
      </div>
    </form>
  );
}
export function IntelligenceWorkspace() {
  const uid = useAuthStore((state) => state.user?.uid);
  return <WorkspaceSession key={uid ?? "signed-out"} uid={uid} />;
}
function WorkspaceSession({ uid }: { uid: string | undefined }) {
  const [view, setView] = useState<WorkspaceView | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [exported, setExported] = useState<string | null>(null);
  const mounted = useRef(true);
  const writing = useRef(false);
  const loadSequence = useRef(0);
  const load = useCallback(async () => {
    const sequence = ++loadSequence.current;
    try {
      const result = await buildingRequest(
        "/api/intelligence/workspace",
        workspaceViewSchema,
      );
      if (mounted.current && sequence === loadSequence.current) {
        setView(result);
        setError(null);
      }
    } catch (cause) {
      if (mounted.current && sequence === loadSequence.current) {
        setError(
          cause instanceof Error
            ? cause.message
            : "Saved context is unavailable",
        );
      }
    } finally {
      if (mounted.current && sequence === loadSequence.current) {
        setLoading(false);
      }
    }
  }, []);
  useEffect(() => {
    mounted.current = true;
    setView(null);
    setExported(null);
    setMessage(null);
    setLoading(true);
    void load();
    return () => {
      mounted.current = false;
    };
  }, [load, uid]);
  async function mutate(
    body: Record<string, unknown>,
    success: string,
    path = "/api/intelligence/workspace",
  ) {
    if (!view || writing.current) {
      return;
    }
    writing.current = true;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await buildingRequest(
        path,
        acknowledgement,
        JSON.stringify({ ...body, expectedRevision: view.workspace.revision }),
      );
      if (mounted.current) {
        setMessage(success);
        setEditing(null);
      }
      await load();
    } catch (cause) {
      if (mounted.current) {
        setError(
          cause instanceof Error
            ? cause.message
            : "The change could not be saved. Reload before retrying.",
        );
      }
    } finally {
      writing.current = false;
      if (mounted.current) {
        setBusy(false);
      }
    }
  }
  async function saveSearch(input: DiscoveryInput) {
    if (!view || writing.current) {
      throw new Error("Reload saved context before adding an intention.");
    }
    writing.current = true;
    setBusy(true);
    try {
      const result = await buildingRequest(
        "/api/intelligence/workspace",
        commandResponse,
        JSON.stringify({
          action: "save",
          expectedRevision: view.workspace.revision,
          request: input.request,
          criteria: input.criteria,
          active: true,
          allowExternalProcessing: false,
        }),
      );
      if (!mounted.current) {
        return;
      }
      const intent = result.workspace.intents.at(-1);
      if (intent) {
        try {
          await buildingRequest(
            "/api/intelligence/workspace/refresh",
            acknowledgement,
            JSON.stringify({
              expectedRevision: result.workspace.revision,
              intentId: intent.id,
            }),
          );
        } catch {
          if (mounted.current) {
            setMessage(
              "Intention saved privately. The first check did not complete. Use Check now to retry.",
            );
          }
        }
      }
      await load();
    } finally {
      writing.current = false;
      if (mounted.current) {
        setBusy(false);
      }
    }
  }
  async function exportData() {
    try {
      const response = await buildingRequest(
        "/api/intelligence/workspace/export",
        z.object({
          exportedAt: z.string(),
          workspace: workspaceSchema,
          scope: z.string(),
        }),
      );
      if (mounted.current) {
        setExported(JSON.stringify(response, null, 2));
      }
    } catch (cause) {
      if (mounted.current) {
        setError(cause instanceof Error ? cause.message : "Export unavailable");
      }
    }
  }
  return (
    <div className="intel-page">
      <header className="intel-heading">
        <p className="intel-eyebrow">Your Buffalo Projects</p>
        <h1>What would move your work forward?</h1>
        <p>
          Keep a few intentions active. New matches stay here, privately.
          Nothing is posted or sent on your behalf.
        </p>
        <a href="/intelligence">Accountless search</a>
      </header>
      {loading ? <p role="status">Loading your private context…</p> : null}
      {error ? (
        <div className="intel-error" role="alert">
          <p>{error}</p>
          <button
            type="button"
            onClick={() => {
              void load();
            }}
          >
            Reload saved context
          </button>
        </div>
      ) : null}
      {message ? <p role="status">{message}</p> : null}
      <DiscoverySearch key={uid} onSave={saveSearch} />
      {view ? (
        <>
          <section className="intel-section" aria-label="Saved intentions">
            <h2>What you are working toward</h2>
            {!view.workspace.intents.length ? (
              <p>
                Search above, then choose “Keep watching this.” The intention
                stays private to your account.
              </p>
            ) : (
              view.workspace.intents.map((intent) => (
                <article className="intel-intent" key={intent.id}>
                  <div>
                    <h3>{intent.request}</h3>
                    <p className="intel-meta">
                      {intent.active ? "Active" : "Paused"} ·{" "}
                      {intent.checkedAt
                        ? `Last checked ${new Date(intent.checkedAt).toLocaleString()}`
                        : "Not checked yet"}
                    </p>
                  </div>
                  <div className="intel-actions">
                    <button
                      disabled={busy || !intent.active}
                      type="button"
                      onClick={() => {
                        void mutate(
                          { intentId: intent.id },
                          "Matches checked. Open the source before acting.",
                          "/api/intelligence/workspace/refresh",
                        );
                      }}
                    >
                      Check now
                    </button>
                    <button
                      disabled={busy}
                      type="button"
                      onClick={() => setEditing(intent.id)}
                    >
                      Edit
                    </button>
                    <button
                      disabled={busy}
                      type="button"
                      onClick={() => {
                        void mutate(
                          {
                            action: "pause",
                            id: intent.id,
                            active: !intent.active,
                          },
                          intent.active ? "Watch paused." : "Watch resumed.",
                        );
                      }}
                    >
                      {intent.active ? "Pause" : "Resume"}
                    </button>
                    <ConfirmButton
                      disabled={busy}
                      label="Remove"
                      question="Remove this intention and its retained match and outcome history?"
                      onConfirm={() => {
                        void mutate(
                          { action: "remove", id: intent.id },
                          "Intention and its retained history removed.",
                        );
                      }}
                    />
                  </div>
                  {editing === intent.id ? (
                    <IntentEditor
                      intent={intent}
                      busy={busy}
                      close={() => setEditing(null)}
                      save={async (request) => {
                        await mutate(
                          {
                            action: "save",
                            id: intent.id,
                            request,
                            criteria: intent.criteria,
                            active: intent.active,
                            allowExternalProcessing:
                              intent.allowExternalProcessing,
                          },
                          "Intention updated.",
                        );
                      }}
                    />
                  ) : null}
                </article>
              ))
            )}
          </section>
          <section className="intel-section" aria-label="Private updates">
            <h2>Worth a look</h2>
            <p className="intel-note">
              Background checks require the hosted worker to be enabled. “Check
              now” runs immediately. Matches are not proof of availability or
              fit.
            </p>
            {!view.items.length ? (
              <p>
                No retained updates yet. Check an active intention to find
                supported matches.
              </p>
            ) : (
              view.items.map(({ receipt, record }) => (
                <article key={receipt.id} className="intel-result">
                  <div className="intel-meta">
                    <span>{record?.kind ?? "Record unavailable"}</span>
                    <span>{receipt.discoveredAt.slice(0, 10)}</span>
                  </div>
                  {record ? (
                    <>
                      <h3>
                        <a href={record.url}>{record.title}</a>
                      </h3>
                      <p>{record.summary.slice(0, 280)}</p>
                      <p className="intel-note">
                        {record.evidence
                          .map(
                            (evidence) =>
                              `${evidence.name}: ${evidence.observedAt?.slice(0, 10) ?? "check date unknown"}`,
                          )
                          .join("; ")}
                      </p>
                      <div className="intel-actions">
                        <button
                          disabled={busy || receipt.status === "saved"}
                          type="button"
                          onClick={() => {
                            void mutate(
                              {
                                action: "outcome",
                                eventId: globalThis.crypto.randomUUID(),
                                receiptId: receipt.id,
                                outcome: "saved",
                              },
                              "Saved to your private context.",
                            );
                          }}
                        >
                          {receipt.status === "saved" ? "Saved" : "Save"}
                        </button>
                        <label className="intel-field">
                          <span>Did something happen?</span>
                          <select
                            disabled={busy}
                            value=""
                            onChange={(event) => {
                              if (event.target.value) {
                                void mutate(
                                  {
                                    action: "outcome",
                                    eventId: globalThis.crypto.randomUUID(),
                                    receiptId: receipt.id,
                                    outcome: event.target.value,
                                  },
                                  "Recorded as your report, not independent verification.",
                                );
                              }
                            }}
                          >
                            <option value="">Record an outcome</option>
                            <option value="contacted">
                              I contacted someone
                            </option>
                            <option value="applied">I applied</option>
                            <option value="attended">I attended</option>
                            <option value="collaborated">
                              We worked together
                            </option>
                            <option value="shipped">I shipped something</option>
                          </select>
                        </label>
                      </div>
                    </>
                  ) : (
                    <p>
                      The source changed, became private, or is unavailable. The
                      prior content is not reconstructed here.
                    </p>
                  )}
                  <button
                    className="intel-quiet"
                    disabled={busy}
                    type="button"
                    onClick={() => {
                      void mutate(
                        {
                          action: "outcome",
                          eventId: globalThis.crypto.randomUUID(),
                          receiptId: receipt.id,
                          outcome: "dismissed",
                        },
                        "Match dismissed.",
                      );
                    }}
                  >
                    Dismiss
                  </button>
                </article>
              ))
            )}
          </section>
          <footer className="intel-section">
            <h2>Your context, your control</h2>
            <p>{view.privacy}</p>
            <p className="intel-note">
              Retention is bounded to 20 intentions, 100 match references, and
              200 reported outcomes. Export includes everything still retained.
              Account deletion removes this workspace with your other
              owner-controlled data.
            </p>
            <div className="intel-actions">
              <button
                disabled={busy}
                type="button"
                onClick={() => {
                  void exportData();
                }}
              >
                Export retained data
              </button>
              <ConfirmButton
                disabled={busy}
                label="Clear this workspace"
                question="Clear all saved intentions, match references, and reported outcomes? This cannot be undone."
                onConfirm={() => {
                  void mutate(
                    { action: "clear" },
                    "Private intelligence context cleared.",
                  );
                  setExported(null);
                }}
              />
            </div>
            {exported ? (
              <details open>
                <summary>Exported data</summary>
                <textarea
                  className="intel-export"
                  aria-label="Your private intelligence export"
                  readOnly
                  value={exported}
                  rows={14}
                />
                <p>
                  Copy this JSON to keep a local record. It contains private
                  context.
                </p>
              </details>
            ) : null}
          </footer>
        </>
      ) : null}
    </div>
  );
}
