"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";

import styles from "./styles.module.css";

import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";

export function SpaceRegistration() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [received, setReceived] = useState(false);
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
        setError("Sign in before registering your space.");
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
      setReceived(true);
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
  return (
    <article className={`${styles["page"]} bp-system`}>
      <Link href="/spaces">Spaces</Link>
      <p className={styles["eyebrow"]}>Spaces · Beta</p>
      <h1>{received ? "Space registered" : "Register your space"}</h1>
      {received ? (
        <div role="status">
          <p>
            We’ve received your details for the Spaces beta. Your space isn’t
            public yet.
          </p>
          <Link href="/spaces">Back to Spaces</Link>
        </div>
      ) : (
        <>
          <p>
            Tell us about the place you operate and what people can do there.
            Registration starts beta setup; it doesn’t publish your space.
          </p>
          <p className={styles["signin"]}>
            <Link href="/signin?redirect=%2Fspaces%2Fregister">Sign in</Link> or{" "}
            <Link href="/signup?redirect=%2Fspaces%2Fregister">
              create an account
            </Link>{" "}
            before filling this out.
          </p>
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
            <Button type="submit" variant="primary" disabled={pending}>
              {pending ? "Registering…" : "Register your space"}
            </Button>
          </form>
        </>
      )}
    </article>
  );
}
