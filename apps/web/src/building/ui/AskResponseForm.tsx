"use client";

import { useEffect, useState, type FormEvent } from "react";
import { z } from "zod";

import { TextField, valueOf } from "./Fields";

import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { authenticatedJsonRequest } from "@/lib/http/authenticatedJsonRequest";
import { useAuthStore } from "@/stores/authStore";

const responseSchema = z.object({
  response: z.object({ id: z.string(), revision: z.number().int() }),
});
export function AskResponseForm({ askId }: { askId: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const initialize = useAuthStore((state) => state.initialize);
  const user = useAuthStore((state) => state.user);
  const initialized = useAuthStore((state) => state.initialized);
  useEffect(() => {
    void initialize();
  }, [initialize]);
  async function respond(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError(null);
    try {
      await authenticatedJsonRequest(
        "/api/building/responses",
        responseSchema,
        JSON.stringify({
          action: "respond",
          askId,
          expectedRevision: 0,
          senderName: valueOf(form, "name"),
          message: valueOf(form, "message"),
          shareWithProjectOwner: form.has("consent"),
        }),
      );
      setSent(true);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Your response could not be sent",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section id="respond" className="build-panel build-no-print">
      <h2>Offer useful help</h2>
      {sent ? (
        <p role="status">
          Your response was saved privately for the Project owner.{" "}
          <a href="/app/build">Read replies in your build workspace</a>.
        </p>
      ) : (
        <form
          className="build-form"
          onSubmit={(event) => {
            void respond(event);
          }}
        >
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
          ) : (
            <p>Your message is shared only with the Project owner.</p>
          )}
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
            label="Share this name and message privately with the Project owner. This does not grant Project access or send email."
          />
          <Button
            type="submit"
            disabled={!initialized || !user}
            status={busy ? "pending" : "idle"}
          >
            Send private response
          </Button>
          {error ? (
            <p role="alert">
              {error} <a href="/app/build">Check existing responses</a> before
              retrying.
            </p>
          ) : null}
        </form>
      )}
    </section>
  );
}
