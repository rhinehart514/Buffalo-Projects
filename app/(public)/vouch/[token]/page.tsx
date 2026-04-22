"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

import { logger } from "@/utils/logger";

type Status = "loading" | "ready" | "submitting" | "done" | "error";

export default function VouchPage() {
  const { token } = useParams<{ token: string }>();

  const [status, setStatus] = useState<Status>("loading");
  const [builderName, setBuilderName] = useState("");

  const [authorName, setAuthorName] = useState("");
  const [authorRole, setAuthorRole] = useState("");
  const [text, setText] = useState("");
  const [fieldError, setFieldError] = useState("");

  // Fetch vouch info
  useEffect(() => {
    if (!token) {
      return;
    }

    const controller = new AbortController();

    void (async () => {
      try {
        const res = await fetch(`/api/vouch/${token}`, {
          signal: controller.signal,
        });
        if (!res.ok) {
          setStatus("error");
          return;
        }
        const data = (await res.json()) as { builderName: string };
        setBuilderName(data.builderName);
        setStatus("ready");
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          setStatus("error");
        }
      }
    })();

    return () => controller.abort();
  }, [token]);

  const handleSubmit = async () => {
    const trimName = authorName.trim();
    const trimRole = authorRole.trim();
    const trimText = text.trim();

    if (!trimName || !trimRole || !trimText) {
      setFieldError("All fields are required.");
      return;
    }
    if (trimText.length > 500) {
      setFieldError("Vouch must be 500 characters or less.");
      return;
    }

    setFieldError("");
    setStatus("submitting");

    try {
      const res = await fetch(`/api/vouch/${token}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          authorName: trimName,
          authorRole: trimRole,
          text: trimText,
        }),
      });

      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as {
          error?: string;
        };
        setFieldError(data.error ?? "Something went wrong. Try again.");
        setStatus("ready");
        return;
      }

      setStatus("done");
    } catch (err) {
      logger.error("Failed to res:", err);
      setFieldError("Network error. Try again.");
      setStatus("ready");
    }
  };

  // ── Loading ──────────────────────────────────────────────────────
  if (status === "loading") {
    return (
      <div className="flex items-center justify-center py-32">
        <div
          role="status"
          aria-label="Loading"
          className="h-6 w-6 animate-spin rounded-full border-2 border-foreground/20 border-t-primary"
        />
      </div>
    );
  }

  // ── Error (token not found / already completed) ──────────────────
  if (status === "error") {
    return (
      <div className="mx-auto max-w-lg px-6 py-32 text-center space-y-4">
        <h1 className="text-xl font-bold text-foreground">
          This vouch link is no longer active
        </h1>
        <p className="text-sm text-muted-foreground">
          It may have already been submitted, or the link is invalid.
        </p>
        <Link
          href="/"
          className="inline-block text-sm text-primary hover:text-primary/80 transition-colors"
        >
          Go to Buffalo
        </Link>
      </div>
    );
  }

  // ── Done ─────────────────────────────────────────────────────────
  if (status === "done") {
    return (
      <div className="mx-auto max-w-lg px-6 py-32 text-center space-y-4">
        <h1 className="text-xl font-bold text-foreground">
          Thanks for your vouch!
        </h1>
        <p className="text-sm text-muted-foreground">
          Your vouch will appear on {builderName}&apos;s project page.
        </p>
        <Link
          href="/"
          className="inline-block text-sm text-primary hover:text-primary/80 transition-colors"
        >
          Learn about Buffalo
        </Link>
      </div>
    );
  }

  // ── Form ─────────────────────────────────────────────────────────
  return (
    <div className="mx-auto max-w-lg px-6 py-16 md:py-24 space-y-8">
      <div className="space-y-2">
        <p className="text-xs font-mono text-primary/70 uppercase tracking-wider">
          Vouch
        </p>
        <h1 className="text-2xl font-bold text-foreground">
          Vouch for {builderName}
        </h1>
        <p className="text-sm text-muted-foreground">
          Write 1-2 sentences about their work. This will appear on their public
          project page.
        </p>
      </div>

      <div className="space-y-5">
        {/* Name */}
        <div className="space-y-1.5">
          <label
            htmlFor="vouch-name"
            className="text-xs font-semibold uppercase tracking-wider text-muted-foreground"
          >
            Your name
          </label>
          <input
            id="vouch-name"
            type="text"
            value={authorName}
            onChange={(e) => setAuthorName(e.target.value)}
            placeholder="Jane Doe"
            className="h-11 w-full rounded-lg border border-border bg-input px-4 text-sm text-foreground placeholder:text-muted-foreground focus:border-ring/40 focus:outline-none focus:ring-1 focus:ring-ring/20"
          />
        </div>

        {/* Role */}
        <div className="space-y-1.5">
          <label
            htmlFor="vouch-role"
            className="text-xs font-semibold uppercase tracking-wider text-muted-foreground"
          >
            Your role
          </label>
          <input
            id="vouch-role"
            type="text"
            value={authorRole}
            onChange={(e) => setAuthorRole(e.target.value)}
            placeholder='e.g., "Cohort 1 Mentor", "Department Head"'
            className="h-11 w-full rounded-lg border border-border bg-input px-4 text-sm text-foreground placeholder:text-muted-foreground focus:border-ring/40 focus:outline-none focus:ring-1 focus:ring-ring/20"
          />
        </div>

        {/* Vouch text */}
        <div className="space-y-1.5">
          <label
            htmlFor="vouch-text"
            className="text-xs font-semibold uppercase tracking-wider text-muted-foreground"
          >
            Your vouch
          </label>
          <textarea
            id="vouch-text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="What did they build? What impressed you?"
            maxLength={500}
            rows={4}
            className="w-full rounded-lg border border-border bg-input px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-ring/40 focus:outline-none focus:ring-1 focus:ring-ring/20 resize-none"
          />
          <p className="text-[10px] text-foreground/20 text-right">
            {text.length}/500
          </p>
        </div>

        {/* Error */}
        {fieldError && <p className="text-xs text-destructive">{fieldError}</p>}

        {/* Submit */}
        <button
          onClick={() => void handleSubmit()}
          disabled={status === "submitting"}
          className="h-12 w-full rounded-lg bg-primary text-sm font-semibold text-foreground hover:brightness-110 transition-all disabled:opacity-50"
        >
          {status === "submitting" ? "Submitting..." : "Submit vouch"}
        </button>
      </div>
    </div>
  );
}
