"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";

import styles from "./styles.module.css";

import { FormPage } from "@/components/patterns/FormPage";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { cn } from "@/lib/utils";

function InterestForm() {
  const [status, setStatus] = useState<"idle" | "pending" | "success">("idle");
  const [error, setError] = useState("");
  const successRef = useRef<HTMLHeadingElement>(null);
  const errorRef = useRef<HTMLParagraphElement>(null);
  const pending = useRef(false);

  useEffect(() => {
    if (status === "success") {
      successRef.current?.focus();
    }
  }, [status]);
  useEffect(() => {
    if (error) {
      errorRef.current?.focus();
    }
  }, [error]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending.current) {
      return;
    }
    pending.current = true;
    setStatus("pending");
    setError("");
    const data = new FormData(event.currentTarget);
    try {
      const response = await fetch("/api/early-access", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(15000),
        body: JSON.stringify({
          email: data.get("email"),
          organization: data.get("organization"),
          interest: data.get("interest"),
          consent: data.get("consent") === "on",
          website: data.get("website"),
        }),
      });
      if (!response.ok) {
        throw new Error(
          response.status === 429
            ? "Too many requests. Please wait a few minutes and try again."
            : "We couldn’t save your request. Your details are still here. Try again, or email hi@buffaloprojects.com.",
        );
      }
      setStatus("success");
    } catch (cause) {
      setError(
        cause instanceof Error && cause.name !== "TimeoutError"
          ? cause.message
          : "This is taking longer than expected. Your details are still here. Please try again.",
      );
      setStatus("idle");
    } finally {
      pending.current = false;
    }
  }

  if (status === "success") {
    return (
      <div className={styles["success"]} role="status">
        <span className={styles["successMark"]} aria-hidden="true">
          ✓
        </span>
        <h3 ref={successRef} tabIndex={-1}>
          We have your request.
        </h3>
        <p>We’ll write to the email you shared about what’s ready to test.</p>
        <p className={styles["fine"]}>
          This is a request to participate, not immediate product access.
        </p>
        <ButtonLink variant="secondary" render={<Link href="/" />}>
          Explore Buffalo Projects
        </ButtonLink>
      </div>
    );
  }

  return (
    <form
      onSubmit={(event) => {
        void submit(event);
      }}
      className={styles["form"]}
      aria-label="Ask to test with us"
      aria-busy={status === "pending"}
    >
      <div className={styles["field"]}>
        <label htmlFor="early-email">Your email</label>
        <Input
          id="early-email"
          name="email"
          type="email"
          autoComplete="email"
          required
          maxLength={254}
          placeholder="you@organization.org"
        />
      </div>
      <div className={styles["field"]}>
        <label htmlFor="early-org">Organization</label>
        <Input
          id="early-org"
          name="organization"
          autoComplete="organization"
          required
          maxLength={160}
          placeholder="Where you work"
        />
      </div>
      <div className={styles["field"]}>
        <label htmlFor="early-interest">
          Who do you help, and what would you like to try? <span>Optional</span>
        </label>
        <Textarea
          id="early-interest"
          name="interest"
          rows={3}
          maxLength={2000}
          placeholder="For example, helping students find jobs that use their project experience."
        />
      </div>
      <div className={styles["honey"]} aria-hidden="true">
        <label htmlFor="early-website">Leave this blank</label>
        <Input
          id="early-website"
          name="website"
          tabIndex={-1}
          autoComplete="off"
        />
      </div>
      <div className={styles["consent"]}>
        <Checkbox
          name="consent"
          required
          label={
            <>
              You can contact me about Buffalo Projects early testing.{" "}
              <Link href="/legal/privacy">Privacy policy</Link>
            </>
          }
        />
      </div>
      {error ? (
        <p
          ref={errorRef}
          className={styles["error"]}
          role="alert"
          tabIndex={-1}
        >
          {error}
        </p>
      ) : null}
      <Button type="submit" status={status} className={styles["submit"]}>
        {status === "pending" ? "Sending your request…" : "Send request"}
      </Button>
      <p className={styles["fine"]}>
        Prefer a conversation?{" "}
        <a href="mailto:hi@buffaloprojects.com?subject=Testing%20with%20Buffalo%20Projects">
          Email us
        </a>
        .
      </p>
    </form>
  );
}

export function EarlyAccess() {
  return (
    <FormPage variant="band" align="top" maxWidth={640}>
      <article className={cn(styles["page"], "bp-system")}>
        <header className={styles["hero"]}>
          <h1>Test new tools with us</h1>
          <p className={styles["intro"]}>
            We try new sources and tools with a few Buffalo organizations before
            anything goes public. Tell us who you help and what you’d like to
            try, and we’ll write back about what’s ready to test.
          </p>
          <p className={styles["note"]}>
            This asks to take part. It doesn’t open anything yet.
          </p>
        </header>
        <section className={styles["plate"]} aria-label="Ask to test with us">
          <InterestForm />
        </section>
      </article>
    </FormPage>
  );
}
