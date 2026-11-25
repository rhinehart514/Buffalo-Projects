"use client";

import { useEffect, useState, type FormEvent } from "react";
import { z } from "zod";

import {
  engagementRoleLabels,
  engagementRoleSchema,
  type EngagementRole,
} from "../contracts";

import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { Field } from "@/components/ui/Field";
import { NativeSelect } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { authenticatedJsonRequest } from "@/lib/http/authenticatedJsonRequest";
import { useAuthStore } from "@/stores/authStore";

const sentSchema = z.object({ engagement: z.object({ id: z.string() }) });

/** What a person can say they were to a project they did not start. */
const PARTS: readonly { role: EngagementRole; words: string }[] = [
  { role: "contributor", words: "I helped make it" },
  { role: "host", words: "I gave space, equipment, a program or money" },
  { role: "user", words: "I use what it made" },
  { role: "attester", words: "I can confirm it happened" },
  { role: "requester", words: "I asked for it" },
];

/**
 * The front door to being credited on a project: a person who took part asks
 * its owner to confirm it, from the project's open ask. Nothing shows on any
 * page until the owner confirms and both keep it.
 */
export function AskTakePartForm({ askId }: { askId: string }) {
  const [role, setRole] = useState<EngagementRole>("contributor");
  const [message, setMessage] = useState("");
  const [showCredit, setShowCredit] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const initialize = useAuthStore((state) => state.initialize);
  const user = useAuthStore((state) => state.user);
  const initialized = useAuthStore((state) => state.initialized);
  useEffect(() => {
    void initialize();
  }, [initialize]);

  async function propose(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await authenticatedJsonRequest(
        "/api/building/engagements",
        sentSchema,
        JSON.stringify({
          action: "propose_from_ask",
          askId,
          role,
          message: message.trim(),
          showCredit,
        }),
      );
      setSent(true);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "That didn’t send. Try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section id="take-part" className="build-panel build-no-print">
      <h2>Took part in this project?</h2>
      {sent ? (
        <p role="status">
          Sent to the project’s owner. It shows on your page and theirs only if
          they confirm and you both keep it.
        </p>
      ) : (
        <form
          className="build-form"
          onSubmit={(event) => {
            void propose(event);
          }}
        >
          {!initialized ? (
            <p role="status">Checking sign-in…</p>
          ) : !user ? (
            <p>
              Sign in to ask the owner to credit you.{" "}
              <a
                href={`/signin?redirect=${encodeURIComponent(`/asks/${askId}#take-part`)}`}
              >
                Sign in
              </a>
            </p>
          ) : (
            <p>
              Ask the owner to confirm what you did. It is a request, not a
              claim: it shows nowhere until they agree.
            </p>
          )}
          <Field.Root className="build-field">
            <Field.Label>What you were to it</Field.Label>
            <NativeSelect
              value={role}
              onChange={(event) =>
                setRole(engagementRoleSchema.parse(event.target.value))
              }
            >
              {PARTS.map(({ role: value, words }) => (
                <option key={value} value={value}>
                  {engagementRoleLabels[value]}: {words}
                </option>
              ))}
            </NativeSelect>
          </Field.Root>
          <Field.Root className="build-field">
            <Field.Label>A note to the owner (optional)</Field.Label>
            <Textarea
              rows={3}
              maxLength={1000}
              value={message}
              onChange={(event) => setMessage(event.target.value)}
            />
          </Field.Root>
          <Checkbox
            checked={showCredit}
            onCheckedChange={setShowCredit}
            label="Show this on my page and the project’s once the owner confirms"
          />
          <Button
            type="submit"
            disabled={!initialized || !user}
            status={busy ? "pending" : "idle"}
          >
            Ask the owner to confirm
          </Button>
          {error ? <p role="alert">{error}</p> : null}
        </form>
      )}
    </section>
  );
}
