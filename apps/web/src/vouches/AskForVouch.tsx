"use client";

import { Link } from "next-view-transitions";
import { useId, useState } from "react";

import { ownerVouchApi, type OwnerVouchApi } from "./ownerVouchApi";
import styles from "./Vouches.module.css";
import { VouchLinkShare } from "./VouchLinkShare";

import { Button } from "@/components/ui/Button";
import { NativeSelect } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import {
  DEFAULT_VOUCH_EXPIRY_DAYS,
  VOUCH_EXPIRY_CHOICES,
  VOUCH_NOTE_MAX,
  type CreatedVouchLink,
} from "@/vouches/contracts";
import { vouchLinkUrl } from "@/vouches/tokenProjection";

type Step =
  | { kind: "idle" }
  | { kind: "composing" }
  | { kind: "created"; link: CreatedVouchLink };

/**
 * Ask a witness to vouch for one project. The link is meant to be handed over
 * in person: someone who watched the work happen answers on the builder's
 * phone or scans the code with their own.
 */
export function AskForVouch({
  projectId,
  projectTitle,
  isPublic,
  api = ownerVouchApi,
}: {
  projectId: string;
  projectTitle: string;
  isPublic: boolean;
  api?: OwnerVouchApi;
}) {
  const noteId = useId();
  const expiryId = useId();
  const [step, setStep] = useState<Step>({ kind: "idle" });
  const [note, setNote] = useState("");
  const [expiresInDays, setExpiresInDays] = useState<number>(
    DEFAULT_VOUCH_EXPIRY_DAYS,
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const create = async () => {
    setBusy(true);
    setError("");
    try {
      const link = await api.createLink({ projectId, note, expiresInDays });
      setStep({ kind: "created", link });
      setNote("");
    } catch (err) {
      setError(
        err instanceof Error && err.message
          ? err.message
          : "Couldn’t create a vouch link. Try again.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className={styles["ask"]} aria-labelledby={`${noteId}-heading`}>
      <h2 id={`${noteId}-heading`}>Vouches</h2>
      <p>
        Someone who saw you build this can vouch for it in their own words.
        {isPublic
          ? " It appears with this project on your profile."
          : " It appears on your profile once this project is public."}
      </p>

      {step.kind === "idle" ? (
        <div className={styles["actions"]}>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => setStep({ kind: "composing" })}
          >
            Ask for a vouch
          </Button>
          <Link href="/app/profile/vouches" className={styles["textLink"]}>
            Your vouches
          </Link>
        </div>
      ) : null}

      {step.kind === "composing" ? (
        <form
          className={styles["form"]}
          onSubmit={(event) => {
            event.preventDefault();
            void create();
          }}
        >
          <label className={styles["label"]} htmlFor={noteId}>
            Note for your witness (optional)
          </label>
          <Textarea
            id={noteId}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            maxLength={VOUCH_NOTE_MAX}
            rows={2}
            placeholder="What should they speak to? For example: the demo you ran at build night."
            disabled={busy}
          />
          <label className={styles["label"]} htmlFor={expiryId}>
            Link works for
          </label>
          <NativeSelect
            id={expiryId}
            className={styles["field"]}
            value={expiresInDays}
            onChange={(event) => setExpiresInDays(Number(event.target.value))}
            disabled={busy}
          >
            {VOUCH_EXPIRY_CHOICES.map((days) => (
              <option key={days} value={days}>
                {days} days
              </option>
            ))}
          </NativeSelect>
          <div className={styles["actions"]}>
            <Button
              type="submit"
              size="sm"
              disabled={busy}
              status={busy ? "pending" : undefined}
            >
              {busy ? "Creating…" : "Create vouch link"}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={busy}
              onClick={() => {
                setStep({ kind: "idle" });
                setError("");
              }}
            >
              Cancel
            </Button>
          </div>
          {error ? (
            <p role="alert" className={styles["error"]}>
              {error}
            </p>
          ) : null}
        </form>
      ) : null}

      {step.kind === "created" ? (
        <>
          <VouchLinkShare
            url={vouchLinkUrl(window.location.origin, step.link.token)}
            expiresAt={step.link.expiresAt}
            projectTitle={projectTitle}
          />
          <div className={styles["actions"]}>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => setStep({ kind: "composing" })}
            >
              Ask someone else
            </Button>
            <Link href="/app/profile/vouches" className={styles["textLink"]}>
              Your vouches
            </Link>
          </div>
        </>
      ) : null}
    </section>
  );
}
