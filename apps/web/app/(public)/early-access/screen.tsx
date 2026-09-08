"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";

import { SourceDetails, SourceSketch } from "./SourceSketch";
import styles from "./styles.module.css";

import { Button, ButtonLink } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { ArrowRight } from "@/icons";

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
          lightcast: data.get("lightcast"),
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
          Your interest is registered.
        </h3>
        <p>
          Thanks for helping shape what’s next. We’ll use the email you shared
          to contact you about early testing.
        </p>
        <p className={styles["fine"]}>
          This is a request to participate, not immediate product access.
        </p>
        <ButtonLink variant="outline" render={<Link href="/" />}>
          Explore Buffalo Projects <ArrowRight size={16} aria-hidden="true" />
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
      aria-label="Request early access"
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
        <textarea
          id="early-interest"
          name="interest"
          rows={3}
          maxLength={2000}
          placeholder="For example, helping students find jobs that use their project experience."
        />
      </div>
      <div className={styles["field"]}>
        <label htmlFor="early-lightcast">
          Does your organization use Lightcast?
        </label>
        <select id="early-lightcast" name="lightcast" defaultValue="exploring">
          <option value="exploring">We’re interested in exploring it</option>
          <option value="yes">Yes, we use Lightcast</option>
          <option value="unsure">I’m not sure</option>
        </select>
      </div>
      <div className={styles["honey"]} aria-hidden="true">
        <label htmlFor="early-website">Leave this blank</label>
        <input
          id="early-website"
          name="website"
          tabIndex={-1}
          autoComplete="off"
        />
      </div>
      <label className={styles["consent"]}>
        <input type="checkbox" name="consent" required />
        <span>
          You can contact me about Buffalo Projects early testing.{" "}
          <Link href="/legal/privacy">Privacy policy</Link>
        </span>
      </label>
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
        {status === "pending" ? "Saving your request…" : "Request early access"}
      </Button>
      <p className={styles["fine"]}>
        Prefer a conversation?{" "}
        <a href="mailto:hi@buffaloprojects.com?subject=Buffalo%20Projects%20early%20access">
          Email us
        </a>
        .
      </p>
    </form>
  );
}

export function EarlyAccess() {
  return (
    <article className={styles["page"]}>
      <div className={styles["opening"]}>
        <header className={styles["hero"]}>
          <p className={styles["eyebrow"]}>
            <span aria-hidden="true" /> Buffalo Projects · Early access
          </p>
          <h1>
            More to
            <br />
            <span className={styles["next"]}>work with.</span>
          </h1>
          <p className={styles["intro"]}>
            We’re bringing new data into Buffalo Projects, starting with
            Lightcast.
            <br className={styles["desktopBreak"]} /> Help us try what comes
            next.
          </p>
          <div className={styles["heroActions"]}>
            <ButtonLink href="#early-access" className={styles["primary"]}>
              Get an early look <ArrowRight size={18} aria-hidden="true" />
            </ButtonLink>
            <span>We’re expanding testing with local organizations.</span>
          </div>
        </header>

        <SourceSketch />
      </div>

      <section
        id="early-access"
        className={styles["access"]}
        aria-labelledby="access-heading"
      >
        <div className={styles["invitation"]}>
          <p className={styles["eyebrow"]}>Come try it with us</p>
          <h2 id="access-heading">Want an early look?</h2>
          <p>
            Tell us a little about your organization and what you’d like to try.
            We’d love to hear where Buffalo Projects could help the people you
            work with.
          </p>
          <div className={styles["expectation"]}>
            <strong>Start with a conversation.</strong>
            <p>
              Tell us about your organization. We’ll follow up about what’s
              available to test and how you could take part.
            </p>
          </div>
        </div>
        <InterestForm />
      </section>
      <SourceDetails />
    </article>
  );
}
