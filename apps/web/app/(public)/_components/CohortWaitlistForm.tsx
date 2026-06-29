"use client";

import { ArrowRight } from "lucide-react";
import { type FormEvent, useState } from "react";

import { Badge, Button, Input } from "@/components/ui-next";

type Status = "idle" | "submitting" | "done" | "error";

/**
 * The capture for the landing's cohort band. Posts to /api/cohort-waitlist (the
 * real server write), then swaps itself for an honest confirmation. No fabricated
 * social proof in any state — the success copy promises exactly what the backend
 * delivers: one note when the first cohort opens.
 *
 * Composed entirely from ui-next primitives (Input / Button / Badge) on the one
 * frosted register (.glass-surface) and semantic tokens — so a later design-system
 * edit propagates here automatically. The data path (fetch → status swap) is
 * unchanged.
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
      <div className="glass-surface rounded-card p-6">
        <Badge variant="success" appearance="light" size="md">
          You&apos;re on the list
        </Badge>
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
      className="glass-surface rounded-card p-5"
    >
      <Input
        id="cohort-email"
        type="email"
        required
        label="Email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="you@email.com"
        autoComplete="email"
      />

      <div className="mt-4">
        <Input
          id="cohort-building"
          type="text"
          label="What are you building? (optional)"
          value={building}
          onChange={(e) => setBuilding(e.target.value)}
          placeholder="One line on what you're shipping"
          maxLength={280}
        />
      </div>

      {error ? (
        <p className="mt-3 text-[13px] text-destructive" role="alert">
          {error}
        </p>
      ) : null}

      <Button
        type="submit"
        block
        size="lg"
        className="mt-5"
        isLoading={status === "submitting"}
        rightIcon={status !== "submitting" ? <ArrowRight /> : undefined}
      >
        {status === "submitting" ? "Saving…" : "Save my spot"}
      </Button>

      <p className="mt-3 text-[11.5px] leading-relaxed text-foreground-secondary">
        No spam. One note when the first cohort opens.
      </p>
    </form>
  );
}
