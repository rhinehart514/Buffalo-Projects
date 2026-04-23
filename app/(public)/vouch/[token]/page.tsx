"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui-next";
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
    <div
      className="min-h-screen flex flex-col"
      style={{ background: "var(--pen-bg, #0C0C0D)" }}
    >
      {/* Header */}
      <div className="flex items-center justify-center h-16">
        <span className="text-[15px] font-semibold text-[var(--pen-text-secondary,#9CA0A8)]">
          Buffalo Projects
        </span>
      </div>

      {/* Centered Card */}
      <div className="flex-1 flex items-center justify-center px-6">
        <div className="w-full max-w-[520px] rounded-[20px] border border-[#FFFFFF10] bg-[#FFFFFF08] backdrop-blur-[24px] p-11 space-y-8">
          {/* Title */}
          <div className="space-y-2">
            <h1 className="text-2xl font-bold text-[var(--pen-text-primary,#F5F5F7)]">
              Vouch for {builderName}
            </h1>
            <p className="text-sm text-[var(--pen-text-secondary,#9CA0A8)]">
              Write 1–3 sentences about what it&apos;s like to work with them.
              Be specific and honest.
            </p>
          </div>

          <div className="space-y-4">
            {/* Name */}
            <div className="space-y-1.5">
              <label
                htmlFor="vouch-name"
                className="text-xs font-medium text-[var(--pen-text-secondary,#9CA0A8)]"
              >
                Your name
              </label>
              <input
                id="vouch-name"
                type="text"
                value={authorName}
                onChange={(e) => setAuthorName(e.target.value)}
                placeholder="Jane Smith"
                className="h-11 w-full rounded-xl border border-[#FFFFFF14] bg-[#FFFFFF06] px-4 text-sm text-[#F5F5F7] placeholder:text-[#5C6078] focus:border-[#6BB8FF40] focus:outline-none focus:ring-1 focus:ring-[#6BB8FF20]"
              />
            </div>

            {/* Role */}
            <div className="space-y-1.5">
              <label
                htmlFor="vouch-role"
                className="text-xs font-medium text-[var(--pen-text-secondary,#9CA0A8)]"
              >
                Your role
              </label>
              <input
                id="vouch-role"
                type="text"
                value={authorRole}
                onChange={(e) => setAuthorRole(e.target.value)}
                placeholder="Product Designer at Acme"
                className="h-11 w-full rounded-xl border border-[#FFFFFF14] bg-[#FFFFFF06] px-4 text-sm text-[#F5F5F7] placeholder:text-[#5C6078] focus:border-[#6BB8FF40] focus:outline-none focus:ring-1 focus:ring-[#6BB8FF20]"
              />
            </div>

            {/* Vouch text */}
            <div className="space-y-1.5">
              <label
                htmlFor="vouch-text"
                className="text-xs font-medium text-[var(--pen-text-secondary,#9CA0A8)]"
              >
                Your vouch
              </label>
              <textarea
                id="vouch-text"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="What was it like working with them?"
                maxLength={500}
                rows={4}
                className="w-full rounded-xl border border-[#FFFFFF14] bg-[#FFFFFF06] px-4 py-3 text-sm text-[#F5F5F7] placeholder:text-[#5C6078] focus:border-[#6BB8FF40] focus:outline-none focus:ring-1 focus:ring-[#6BB8FF20] resize-none"
              />
              <p className="text-[11px] text-[var(--pen-text-tertiary,#6B6F76)] text-right">
                {text.length} / 500
              </p>
            </div>

            {/* Error */}
            {fieldError && (
              <p className="text-xs text-[var(--pen-danger,#F87171)]">
                {fieldError}
              </p>
            )}

            {/* Submit */}
            <Button
              onClick={() => void handleSubmit()}
              disabled={status === "submitting"}
              isLoading={status === "submitting"}
              block
              size="lg"
            >
              {status === "submitting" ? "Submitting..." : "Submit Vouch"}
            </Button>
          </div>

          {/* Footer */}
          <p className="text-xs text-center text-[var(--pen-text-tertiary,#6B6F76)]">
            Your vouch will be visible on their profile once approved.
          </p>
        </div>
      </div>
    </div>
  );
}
