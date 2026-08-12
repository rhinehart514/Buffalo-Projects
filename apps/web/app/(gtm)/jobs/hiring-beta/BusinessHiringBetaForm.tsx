"use client";

import type { BusinessHiringTiming } from "@buffalo/schema";
import { type FormEvent, useEffect, useRef, useState } from "react";

import {
  Alert,
  Button,
  Checkbox,
  Input,
  Select,
  Textarea,
} from "@/components/ui";

type SubmissionStatus = "idle" | "submitting" | "saved" | "error";

export function BusinessHiringBetaForm() {
  const [contactName, setContactName] = useState("");
  const [email, setEmail] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [website, setWebsite] = useState("");
  const [roleTitle, setRoleTitle] = useState("");
  const [roleOutcome, setRoleOutcome] = useState("");
  const [hiringTiming, setHiringTiming] =
    useState<BusinessHiringTiming>("hiring_now");
  const [communicationConsent, setCommunicationConsent] = useState(false);
  const [faxNumber, setFaxNumber] = useState("");
  const [status, setStatus] = useState<SubmissionStatus>("idle");
  const receiptRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (status === "saved") {
      receiptRef.current?.focus();
    }
  }, [status]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus("submitting");

    try {
      const response = await fetch("/api/discover/org/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contactName,
          email,
          businessName,
          ...(website.trim() ? { website } : {}),
          roleTitle,
          roleOutcome,
          hiringTiming,
          communicationConsent,
          faxNumber,
        }),
      });
      if (!response.ok) {
        throw new Error("request_failed");
      }
      setStatus("saved");
    } catch {
      setStatus("error");
    }
  }

  if (status === "saved") {
    return (
      <div
        role="status"
        aria-live="polite"
        className="border-y border-border py-7"
      >
        <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-blue-300">
          Request received
        </p>
        <h2
          ref={receiptRef}
          tabIndex={-1}
          className="mt-3 text-[26px] font-medium tracking-[-0.025em] text-foreground focus:outline-none"
        >
          We have the role.
        </h2>
        <p className="mt-3 max-w-[56ch] text-[13px] leading-6 text-foreground-secondary">
          We’ll review whether this role fits the first private tests and
          contact {email}. This request does not create an account or expose any
          builder information.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={(event) => void handleSubmit(event)}>
      <div className="grid gap-5 sm:grid-cols-2">
        <Input
          id="business-beta-name"
          name="contactName"
          label="Your name"
          required
          autoComplete="name"
          maxLength={100}
          value={contactName}
          onChange={(event) => setContactName(event.target.value)}
        />
        <Input
          id="business-beta-email"
          name="email"
          label="Work email"
          type="email"
          required
          autoComplete="email"
          maxLength={254}
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        <Input
          id="business-beta-business"
          name="businessName"
          label="Buffalo-area business"
          required
          autoComplete="organization"
          maxLength={160}
          value={businessName}
          onChange={(event) => setBusinessName(event.target.value)}
        />
        <Input
          id="business-beta-website"
          name="website"
          label="Website (optional)"
          type="url"
          inputMode="url"
          autoComplete="url"
          maxLength={500}
          placeholder="https://"
          value={website}
          onChange={(event) => setWebsite(event.target.value)}
        />
      </div>

      <div className="mt-5 grid gap-5 sm:grid-cols-[minmax(0,1fr)_180px]">
        <Input
          id="business-beta-role"
          name="roleTitle"
          label="One role you need to fill"
          required
          maxLength={160}
          placeholder="e.g. Operations lead"
          value={roleTitle}
          onChange={(event) => setRoleTitle(event.target.value)}
        />
        <Select
          id="business-beta-timing"
          name="hiringTiming"
          label="Hiring timing"
          required
          value={hiringTiming}
          onChange={(event) =>
            setHiringTiming(event.target.value as BusinessHiringTiming)
          }
        >
          <option value="hiring_now">Hiring now</option>
          <option value="next_90_days">Next 90 days</option>
          <option value="exploring">Exploring</option>
        </Select>
      </div>

      <Textarea
        id="business-beta-outcome"
        name="roleOutcome"
        label="What must this person be able to do?"
        helperText={`${roleOutcome.length}/500 · Describe the outcome, not a résumé checklist.`}
        required
        rows={4}
        maxLength={500}
        className="mt-0 min-h-28 resize-y"
        containerClassName="mt-5"
        placeholder="In the first six months, this person needs to…"
        value={roleOutcome}
        onChange={(event) => setRoleOutcome(event.target.value)}
      />

      <Checkbox
        id="business-beta-consent"
        name="communicationConsent"
        required
        checked={communicationConsent}
        onCheckedChange={setCommunicationConsent}
        label="Buffalo Projects may email me about this private hiring beta."
        description={
          <span>
            We’ll only use these details to evaluate and run the beta. Read the{" "}
            <a
              href="/legal/privacy"
              className="focus-blue underline decoration-border underline-offset-4 hover:text-foreground"
            >
              privacy policy
            </a>
            .
          </span>
        }
        className="mt-5 text-foreground-secondary"
      />

      <div className="sr-only" aria-hidden="true">
        <label htmlFor="business-beta-fax">Fax number</label>
        <input
          id="business-beta-fax"
          name="faxNumber"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={faxNumber}
          onChange={(event) => setFaxNumber(event.target.value)}
        />
      </div>

      {status === "error" ? (
        <Alert role="alert" variant="destructive" className="mt-5">
          We couldn’t save the request. Your answers are still here. Try again.
        </Alert>
      ) : null}

      <div className="mt-6 flex flex-col gap-3 border-t border-border pt-5 sm:flex-row sm:items-center">
        <Button
          type="submit"
          size="lg"
          disabled={status === "submitting"}
          aria-busy={status === "submitting" || undefined}
          className="min-h-11"
        >
          {status === "submitting" ? "Sending request…" : "Request beta access"}
        </Button>
        <p className="text-[11px] leading-5 text-foreground-tertiary">
          Limited first test. No account is created.
        </p>
      </div>
    </form>
  );
}
