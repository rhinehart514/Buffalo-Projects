"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";

import { AskTakePartForm } from "./AskTakePartForm";

import { TextField, valueOf } from "@/building/ui/Fields";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import type { ResponseView } from "@/exchanges/projectContracts";
import { readMyResponse, runResponse } from "@/exchanges/ui/responseClient";
import { useAuthStore } from "@/stores/authStore";

const STATE: Record<ResponseView["status"], string> = {
  sent: "Sent. The project’s owners can reply here.",
  replied: "Replied.",
  closed: "Closed without a reply.",
  withdrawn: "You took this back.",
};

/**
 * What a person can do about an open ask, in the order they would do it: say
 * how they can help, then, only if they ask for it, say what they did so the
 * owner can credit them. The response grants nothing and leads nowhere on its
 * own; the credit is its own request.
 */
export function AskParticipation({ askId }: { askId: string }) {
  const initialize = useAuthStore((state) => state.initialize);
  const user = useAuthStore((state) => state.user);
  const initialized = useAuthStore((state) => state.initialized);
  const [mine, setMine] = useState<ResponseView | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [crediting, setCrediting] = useState(false);
  useEffect(() => {
    void initialize();
  }, [initialize]);

  const uid = user?.uid ?? null;
  const load = useCallback(async () => {
    if (!uid) {
      return;
    }
    try {
      const found = await readMyResponse(askId);
      setMine(found);
      if (found?.news) {
        // Looking at a reply is what makes it no longer news.
        await runResponse(
          { action: "seen", id: found.id },
          "Couldn’t mark it read.",
        ).catch(() => undefined);
      }
    } catch {
      setError("Couldn’t load your response. Reload to try again.");
    }
  }, [askId, uid]);
  useEffect(() => {
    void load();
  }, [load]);

  async function act(run: () => Promise<ResponseView>) {
    setBusy(true);
    setError(null);
    try {
      setMine(await run());
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "That didn’t go through. Nothing changed.",
      );
    } finally {
      setBusy(false);
    }
  }

  function respond(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void act(() =>
      runResponse(
        {
          action: "respond",
          askId,
          senderName: valueOf(form, "name"),
          message: valueOf(form, "message"),
          shareWithProjectOwner: true,
        },
        "Your response could not be sent",
      ),
    );
  }

  const live = mine && mine.status !== "withdrawn" ? mine : null;
  return (
    <section id="respond" className="build-panel build-no-print">
      <h2>Offer useful help</h2>
      {!initialized ? (
        <p role="status">Checking sign-in…</p>
      ) : !user ? (
        <p>
          You need a signed-in Builder account.{" "}
          <a
            href={`/signin?redirect=${encodeURIComponent(`/asks/${askId}#respond`)}`}
          >
            Sign in
          </a>{" "}
          before responding.
        </p>
      ) : null}
      {live ? (
        <div role="status">
          <p>{STATE[live.status]}</p>
          <p>
            <strong>You:</strong> {live.message}
          </p>
          {live.reply ? (
            <p>
              <strong>Their reply:</strong> {live.reply}
            </p>
          ) : null}
          {live.status === "sent" ? (
            <Button
              variant="outline"
              status={busy ? "pending" : "idle"}
              onClick={() =>
                void act(() =>
                  runResponse(
                    { action: "withdraw", id: live.id },
                    "That didn’t go through. Nothing changed.",
                  ),
                )
              }
            >
              Take it back
            </Button>
          ) : null}
        </div>
      ) : (
        <form className="build-form" onSubmit={respond}>
          {user ? (
            <p>
              Your name and message are shared only with the people who run this
              project.
            </p>
          ) : null}
          <TextField
            label="Name to share with the owner"
            name="name"
            required
            maxLength={100}
          />
          <TextField
            label="How can you help?"
            name="message"
            required
            multiline
            maxLength={2000}
          />
          <Checkbox
            name="consent"
            required
            label="Share this name and message privately with the project’s owners. This does not grant Project access or send email."
          />
          <Button
            type="submit"
            disabled={!initialized || !user}
            status={busy ? "pending" : "idle"}
          >
            Send private response
          </Button>
        </form>
      )}
      {error ? <p role="alert">{error}</p> : null}
      <h3>Took part in this project?</h3>
      {crediting ? (
        <AskTakePartForm askId={askId} />
      ) : (
        <>
          <p>
            Sending a response doesn’t credit you. If you helped make it or used
            it, ask the owner to confirm what you did.
          </p>
          <Button variant="outline" onClick={() => setCrediting(true)}>
            Ask to be credited
          </Button>
        </>
      )}
    </section>
  );
}
