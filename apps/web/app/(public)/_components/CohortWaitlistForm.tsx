"use client";

import { ArrowRight, Check } from "lucide-react";
import { type FormEvent, useState } from "react";

type Status = "idle" | "submitting" | "done" | "error";

/**
 * The capture for the landing's cohort band. Posts to /api/cohort-waitlist (the
 * real server write), then swaps itself for an honest confirmation. No fabricated
 * social proof in any state — the success copy promises exactly what the backend
 * delivers: one note when the first cohort opens.
 */
export function CohortWaitlistForm() {
  const [email, setEmail] = useState("");
  const [building, setBuilding] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (status === "submitting") {
      return;
    }
    setStatus("submitting");
    setError(null);
    try {
      const res = await fetch("/api/cohort-waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          ...(building.trim() ? { building: building.trim() } : {}),
        }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;
        setError(data?.error ?? "Something went wrong. Try again.");
        setStatus("error");
        return;
      }
      setStatus("done");
    } catch {
      setError("Couldn't reach the server. Try again.");
      setStatus("error");
    }
  }

  if (status === "done") {
    return (
      <div className="rounded-card border border-success/30 bg-card p-6 shadow-card">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-success/30 bg-success/10 px-2.5 py-1 text-[12px] font-medium text-success">
          <Check className="size-3.5" strokeWidth={2.5} aria-hidden />{" "}
          You&apos;re on the list
        </span>
        <p className="mt-4 text-[15px] leading-relaxed text-foreground">
          You&apos;ll get one note when the first cohort opens. Until then, the
          best move is to keep your record current — that&apos;s how we&apos;ll
          know you actually build.
        </p>
      </div>
    );
  }

  return (
    <form
      onSubmit={(e) => void onSubmit(e)}
      className="rounded-card border border-border bg-card p-5 shadow-card"
    >
      <label
        htmlFor="cohort-email"
        className="block text-[12px] font-medium text-foreground-secondary"
      >
        Email
      </label>
      <input
        id="cohort-email"
        type="email"
        required
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="you@email.com"
        autoComplete="email"
        className="focus-blue mt-1.5 w-full rounded-xl border border-border bg-muted px-3.5 py-2.5 text-[14px] text-foreground placeholder:text-muted-foreground"
      />

      <label
        htmlFor="cohort-building"
        className="mt-4 block text-[12px] font-medium text-foreground-secondary"
      >
        What are you building?{" "}
        <span className="text-muted-foreground">(optional)</span>
      </label>
      <input
        id="cohort-building"
        type="text"
        value={building}
        onChange={(e) => setBuilding(e.target.value)}
        placeholder="One line on what you're shipping"
        maxLength={280}
        className="focus-blue mt-1.5 w-full rounded-xl border border-border bg-muted px-3.5 py-2.5 text-[14px] text-foreground placeholder:text-muted-foreground"
      />

      {error ? (
        <p className="mt-3 text-[13px] text-destructive" role="alert">
          {error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={status === "submitting"}
        className="focus-blue mt-5 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-foreground px-5 text-[14.5px] font-semibold text-background transition-opacity hover:opacity-90 disabled:opacity-60"
      >
        {status === "submitting" ? "Saving…" : "Save my spot"}
        {status !== "submitting" ? (
          <ArrowRight className="size-4" strokeWidth={2} aria-hidden />
        ) : null}
      </button>

      <p className="mt-3 text-[11.5px] leading-relaxed text-muted-foreground">
        No spam. One note when the first cohort opens.
      </p>
    </form>
  );
}
