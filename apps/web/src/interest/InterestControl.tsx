"use client";

// A quiet control on a public page: follow an Organization, or say you're
// interested in a role or event. Signed-out visitors either get the email door
// in place of the button (`signedOutDoor`), nothing at all (`null`, when the
// page already offers a door of its own), or are sent to sign in and back.
// It only ever writes when the person presses it.

import { useCallback, useEffect, useState } from "react";

import { interestClient } from "./client";
import {
  INTEREST_NOTE_MAX,
  targetKey,
  type InterestLevel,
  type InterestState,
  type InterestTarget,
} from "./contracts";
import type { INTEREST_DOOR } from "./doorIntent";

import { Button, ButtonLink } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { Field } from "@/components/ui/Field";
import { Textarea } from "@/components/ui/Textarea";
import { doorIntent } from "@/emailDoor/contracts";
import { EmailDoorField } from "@/emailDoor/EmailDoorField";
import { Check } from "@/icons";
import { watchSignedIn } from "@/services/http/clientAuth";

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
  /**
   * What a signed-out visitor sees. Unset sends the button to /signin (an
   * Organization's follow). An object opens the email door on the choice with
   * that level, and `sentNote` says what opening the link will do. `null`
   * shows nothing, for a page whose own door already asks.
   */
  signedOutDoor?: { level: InterestLevel; sentNote: string } | null;
  /** Who is signed in; the page's own Firebase session unless a test supplies one. */
  watchAuth?: typeof watchSignedIn;
}

export function InterestControl({
  target,
  label,
  href,
  choices,
  organizationName,
  className,
  signedOutDoor,
  watchAuth = watchSignedIn,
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
      watchAuth((user) => {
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
    [key, target, watchAuth],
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
  // In a record's rail the button is as wide as the moves above it.
  const inRail = signedOutDoor !== undefined;
  const canAdd = Boolean(state) && target.kind !== "organization";

  if (signedIn === false && signedOutDoor !== undefined) {
    const choice = choices.find((item) => item.level === signedOutDoor?.level);
    return signedOutDoor && choice ? (
      <div className={className}>
        <EmailDoorField
          quiet
          fill
          actionLabel={choice.label}
          intent={doorIntent<typeof INTEREST_DOOR>("interest", {
            target,
            level: choice.level,
            label,
            href,
          })}
          sentNote={signedOutDoor.sentNote}
        />
      </div>
    ) : null;
  }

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
            >
              {choice.label}
            </ButtonLink>
          ) : (
            <Button
              key={choice.level}
              variant="secondary"
              className={inRail ? "w-full" : undefined}
              aria-pressed={on}
              disabled={signedIn === null || busy !== null}
              onClick={() => void press(choice)}
            >
              {on ? (
                <>
                  <Check aria-hidden="true" className="size-4" />
                  {choice.pressed}
                </>
              ) : (
                choice.label
              )}
            </Button>
          );
        })}
        {canAdd && !adding ? (
          <Button variant="ghost" onClick={() => setAdding(true)}>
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
            <Field.Label className="text-body text-ink-2">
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
            <Button type="submit" variant="secondary">
              Save
            </Button>
            <Button variant="ghost" onClick={() => setAdding(false)}>
              Cancel
            </Button>
          </div>
        </form>
      ) : null}

      <p role="status" className="mt-2 min-h-5 text-meta text-ink-2">
        {message ??
          (state && !adding
            ? "Lasts 90 days. You can end it in Settings."
            : "")}
      </p>
    </div>
  );
}
