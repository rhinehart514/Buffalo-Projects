"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent, type MouseEvent } from "react";

import styles from "./styles.module.css";

import { FormPage } from "@/components/patterns/FormPage";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { EmailDoorField } from "@/emailDoor/EmailDoorField";
import { cn } from "@/lib/utils";
import { watchSignedIn } from "@/presence/clientAuth";

const LEAD =
  "Tell us about the place you operate and what people can do there. Registering starts beta setup. It doesn’t publish your space.";

/**
 * Registering a space. A signed-out person meets the email door first, so no
 * one types a whole form only to be told to sign in; the link lands them back
 * on `returnTo` with the form open.
 */
function RegistrationBody({
  returnTo,
  onReceived,
}: {
  returnTo: string;
  onReceived: () => void;
}) {
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => watchSignedIn((user) => setSignedIn(Boolean(user))), []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setPending(true);
    setError("");
    try {
      const { auth } = await import("@/services/firebaseAuthClient");
      await auth?.authStateReady();
      const token = await auth?.currentUser?.getIdToken();
      if (!token) {
        setSignedIn(false);
        return;
      }
      const response = await fetch("/api/spaces/register", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: data.get("name"),
          address: data.get("address"),
          description: data.get("description"),
        }),
      });
      const result = (await response.json()) as { error?: string };
      if (!response.ok) {
        throw new Error(
          result.error ?? "Your registration could not be saved.",
        );
      }
      onReceived();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Your registration could not be saved. Try again.",
      );
    } finally {
      setPending(false);
    }
  }

  if (signedIn === null) {
    return (
      <p className={styles["status"]} role="status">
        Checking whether you’re signed in…
      </p>
    );
  }
  if (!signedIn) {
    return (
      <div className={styles["door"]}>
        <EmailDoorField
          startOpen
          returnTo={returnTo}
          submitLabel="Send link"
          sentNote="Open the link and you’ll land back here with the form ready."
        />
      </div>
    );
  }
  return (
    <form
      onSubmit={(event) => {
        void submit(event);
      }}
      className={styles["form"]}
    >
      <Field.Root>
        <Field.Label>Space name</Field.Label>
        <Input
          name="name"
          required
          maxLength={160}
          autoComplete="organization"
        />
      </Field.Root>
      <Field.Root>
        <Field.Label>Street address</Field.Label>
        <Input
          name="address"
          required
          minLength={5}
          maxLength={400}
          autoComplete="street-address"
        />
      </Field.Root>
      <Field.Root>
        <Field.Label>What can people do here?</Field.Label>
        <Textarea
          name="description"
          required
          minLength={10}
          maxLength={2000}
          rows={3}
        />
      </Field.Root>
      {error ? <p role="alert">{error}</p> : null}
      <div className={styles["foot"]}>
        <Button type="submit" variant="primary" disabled={pending}>
          {pending ? "Registering…" : "Register your space"}
        </Button>
      </div>
    </form>
  );
}

function Received() {
  return (
    <div role="status" className={styles["received"]}>
      <p>
        We’ve received your details for the Spaces beta. Your space isn’t public
        yet.
      </p>
      <Link href="/spaces">Back to Spaces</Link>
    </div>
  );
}

/** The standalone page, for direct links. */
export function SpaceRegistration() {
  const [received, setReceived] = useState(false);
  return (
    <FormPage align="top" maxWidth={560}>
      <div className={styles["plate"]}>
        <Link href="/spaces" className={styles["back"]}>
          ← Spaces
        </Link>
        <h1>{received ? "Space registered" : "Register your space"}</h1>
        {received ? (
          <Received />
        ) : (
          <>
            <p className={styles["lead"]}>{LEAD}</p>
            <RegistrationBody
              returnTo="/spaces/register"
              onReceived={() => setReceived(true)}
            />
          </>
        )}
      </div>
    </FormPage>
  );
}

/**
 * "Register your space" on /spaces: a link to the page that opens the same
 * form as a sheet over the directory. `?register=1` reopens it after the
 * emailed link brings a person back.
 */
export function RegisterSpaceSheet({ className }: { className?: string }) {
  const [open, setOpen] = useState(false);
  const [received, setReceived] = useState(false);
  useEffect(() => {
    if (new URLSearchParams(window.location.search).has("register")) {
      setOpen(true);
    }
  }, []);
  const openSheet = (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button) {
      return;
    }
    event.preventDefault();
    setOpen(true);
  };
  return (
    <>
      <a href="/spaces/register" className={className} onClick={openSheet}>
        Register your space
      </a>
      <Dialog.Root
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) {
            setReceived(false);
          }
        }}
      >
        <Dialog.Portal>
          <Dialog.Backdrop className={styles["backdrop"]} />
          <Dialog.Popup className={cn(styles["sheet"], "bp-system")}>
            <Dialog.Title className={styles["sheetTitle"]}>
              {received ? "Space registered" : "Register your space"}
            </Dialog.Title>
            {received ? (
              <Received />
            ) : (
              <>
                <Dialog.Description className={styles["lead"]}>
                  {LEAD}
                </Dialog.Description>
                <RegistrationBody
                  returnTo="/spaces?register=1"
                  onReceived={() => setReceived(true)}
                />
              </>
            )}
            <Dialog.Close className={styles["close"]}>Close</Dialog.Close>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
