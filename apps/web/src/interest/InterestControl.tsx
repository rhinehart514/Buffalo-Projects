"use client";

// A quiet control on a public page: follow an Organization, or say you're
// interested in a role or event. Signed-out visitors are sent to sign in and
// back. It only ever writes when the person presses it.

import { useCallback, useEffect, useState } from "react";

import { interestClient } from "./client";
import {
  INTEREST_NOTE_MAX,
  targetKey,
  type InterestLevel,
  type InterestState,
  type InterestTarget,
} from "./contracts";

import { Button, ButtonLink } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { Field } from "@/components/ui/Field";
import { Textarea } from "@/components/ui/Textarea";
import { Check } from "@/icons";
import { watchSignedIn } from "@/presence/clientAuth";

export interface InterestChoice {
  level: InterestLevel;
  /** The button before it's pressed, in the person's words. */
  label: string;
  /** The same button once it is, in one word or two. */
  pressed: string;
}

interface Props {
  target: InterestTarget;
  /** What the person's own list calls it. */
  label: string;
  /** Where the person's list links back to. */
  href: string;
  choices: readonly InterestChoice[];
  /** Offered with a note on roles and events; follow has nothing to add. */
  organizationName?: string;
  className?: string;
}

export function InterestControl({
  target,
  label,
  href,
  choices,
  organizationName,
  className,
}: Props) {
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [state, setState] = useState<InterestState | null>(null);
  const [busy, setBusy] = useState<InterestLevel | null>(null);
  const [adding, setAdding] = useState(false);
  const [shared, setShared] = useState(false);
  const [note, setNote] = useState("");
  const [message, setMessage] = useState<string | null>(null);

  const key = targetKey(target);

  useEffect(
    () =>
      watchSignedIn((user) => {
        setSignedIn(Boolean(user));
        setState(null);
        if (!user) {
          return;
        }
        interestClient
          .states([target])
          .then((found) => {
            const mine = found[key] ?? null;
            setState(mine);
            setShared(mine?.shared ?? false);
            setNote(mine?.note ?? "");
          })
          .catch(() => undefined);
      }),
    [key, target],
  );

  const save = useCallback(
    async (level: InterestLevel, withShared: boolean, withNote: string) => {
      setBusy(level);
      setMessage(null);
      try {
        const next = await interestClient.express({
          target,
          level,
          shared: withShared,
          note: withNote,
          label,
          href,
        });
        setState(next);
        return true;
      } catch (error) {
        setMessage(
          error instanceof Error
            ? error.message
            : "That didn’t save. Try again.",
        );
        return false;
      } finally {
        setBusy(null);
      }
    },
    [target, label, href],
  );

  const press = async (choice: InterestChoice) => {
    if (state?.level === choice.level) {
      setBusy(choice.level);
      setMessage(null);
      try {
        await interestClient.withdraw(target);
        setState(null);
        setAdding(false);
        setShared(false);
        setNote("");
      } catch {
        setMessage("That didn’t save. Try again.");
      } finally {
        setBusy(null);
      }
      return;
    }
    await save(choice.level, shared, note);
  };

  const signInHref = `/signin?redirect=${encodeURIComponent(href)}`;
  const canAdd = Boolean(state) && target.kind !== "organization";

  return (
    <div className={className}>
      <div className="flex flex-wrap items-center gap-2">
        {choices.map((choice) => {
          const on = state?.level === choice.level;
          return signedIn === false ? (
            <ButtonLink
              key={choice.level}
              href={signInHref}
              variant="secondary"
              className="min-h-11"
            >
              {choice.label}
            </ButtonLink>
          ) : (
            <Button
              key={choice.level}
              variant="secondary"
              className={on ? "min-h-11 font-semibold" : "min-h-11"}
              aria-pressed={on}
              disabled={signedIn === null || busy !== null}
              onClick={() => void press(choice)}
            >
              {on ? (
                <>
                  <Check aria-hidden="true" className="mr-1.5 size-4" />
                  {choice.pressed}
                </>
              ) : (
                choice.label
              )}
            </Button>
          );
        })}
        {canAdd && !adding ? (
          <Button
            variant="ghost"
            className="min-h-11"
            onClick={() => setAdding(true)}
          >
            {state?.note || state?.shared ? "Edit note" : "Add a note"}
          </Button>
        ) : null}
      </div>

      {state && adding ? (
        <form
          className="mt-3 flex flex-col gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            void save(state.level, shared, note.trim()).then((ok) => {
              if (ok) {
                setAdding(false);
                setMessage(
                  shared && organizationName
                    ? `${organizationName} can see your name and note.`
                    : "Saved.",
                );
              }
            });
          }}
        >
          <Field.Root>
            <Field.Label className="text-sm text-foreground-secondary">
              Anything they should know? Optional
            </Field.Label>
            <Textarea
              rows={3}
              maxLength={INTEREST_NOTE_MAX}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              className="px-3 py-2"
            />
          </Field.Root>
          {organizationName ? (
            <Checkbox
              checked={shared}
              onCheckedChange={(checked) => setShared(checked === true)}
              label={`Let ${organizationName} see my name`}
              description="Only the people on their team. Otherwise they see a count."
            />
          ) : null}
          <div className="flex gap-2">
            <Button type="submit" variant="secondary" className="min-h-11">
              Save
            </Button>
            <Button
              variant="ghost"
              className="min-h-11"
              onClick={() => setAdding(false)}
            >
              Cancel
            </Button>
          </div>
        </form>
      ) : null}

      <p
        role="status"
        className="mt-2 min-h-5 text-xs text-foreground-secondary"
      >
        {message ??
          (state && !adding
            ? "Lasts 90 days. You can end it in Settings."
            : "")}
      </p>
    </div>
  );
}
