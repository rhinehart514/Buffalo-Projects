"use client";

import { type FormEvent, useState } from "react";

type SubmissionStatus = "idle" | "submitting" | "success" | "error";

export function CohortInterestForm() {
  const [email, setEmail] = useState("");
  const [exploration, setExploration] = useState("");
  const [communicationConsent, setCommunicationConsent] = useState(false);
  const [company, setCompany] = useState("");
  const [status, setStatus] = useState<SubmissionStatus>("idle");
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus("submitting");
    setError(null);

    try {
      const response = await fetch("/api/cohort-interest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          communicationConsent,
          ...(exploration.trim() ? { exploration: exploration.trim() } : {}),
          company,
        }),
      });

      if (!response.ok) {
        throw new Error("request_failed");
      }

      setStatus("success");
    } catch {
      setStatus("error");
      setError("We couldn’t save your interest. Please try again.");
    }
  }

  if (status === "success") {
    return (
      <div role="status" className="border-t border-white pt-5">
        <p className="text-base font-semibold text-white">Interest received.</p>
        <p className="mt-2 text-sm leading-relaxed text-white/60">
          We’ll email when there is a concrete session to share.
        </p>
        <p className="mt-2 text-xs leading-relaxed text-white/45">
          This does not reserve a date or seat. An email is not an RSVP.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={(event) => void handleSubmit(event)} className="space-y-5">
      <div>
        <label htmlFor="cohort-email" className="block text-sm font-medium">
          Email
        </label>
        <input
          id="cohort-email"
          name="email"
          type="email"
          required
          autoComplete="email"
          maxLength={254}
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className="mt-2 h-12 w-full border border-white/30 bg-black px-3 text-base text-white outline-none placeholder:text-white/35 focus:border-white"
          placeholder="you@example.com"
        />
      </div>

      <div>
        <label
          htmlFor="cohort-exploration"
          className="block text-sm font-medium"
        >
          What do you want to explore?{" "}
          <span className="text-white/50">Optional</span>
        </label>
        <textarea
          id="cohort-exploration"
          name="exploration"
          rows={3}
          maxLength={280}
          value={exploration}
          onChange={(event) => setExploration(event.target.value)}
          className="mt-2 w-full resize-y border border-white/30 bg-black px-3 py-3 text-base text-white outline-none placeholder:text-white/35 focus:border-white"
          placeholder="A question, skill, or thing you want to build"
        />
      </div>

      <label className="flex items-start gap-3 text-sm leading-relaxed text-white/70">
        <input
          type="checkbox"
          name="communicationConsent"
          required
          checked={communicationConsent}
          onChange={(event) => setCommunicationConsent(event.target.checked)}
          className="mt-1 size-4 shrink-0 accent-white"
        />
        <span>
          I agree to receive email about Buffalo Projects Open Cohorts. I can
          unsubscribe at any time.
        </span>
      </label>

      <div className="sr-only" aria-hidden="true">
        <label htmlFor="cohort-company">Company</label>
        <input
          id="cohort-company"
          name="company"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={company}
          onChange={(event) => setCompany(event.target.value)}
        />
      </div>

      {error ? (
        <p role="alert" className="text-sm text-red-300">
          {error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={status === "submitting"}
        className="border border-white bg-white px-5 py-3 text-sm font-semibold text-black transition-colors hover:bg-black hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white disabled:cursor-wait disabled:opacity-60"
      >
        {status === "submitting" ? "Sending…" : "Share my interest"}
      </button>
    </form>
  );
}
