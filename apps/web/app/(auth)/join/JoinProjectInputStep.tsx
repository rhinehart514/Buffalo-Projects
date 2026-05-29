"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";

import {
  LiveWorkPreview,
  ParsingDots,
  type OwnershipIntent,
} from "./JoinShared";

import {
  AuthAlert,
  AuthHeader,
  AuthSubmitButton,
} from "@/components/auth/FocusShell";
import { Button, Textarea } from "@/components/ui-next";
import { AlertCircle } from "@/icons";
import type { ParsedArtifact } from "@/services/artifactParserService";
import { logger } from "@/utils/logger";

export function JoinProjectInputStep({
  onArtifact,
}: {
  onArtifact: (
    artifact: ParsedArtifact,
    raw: string,
    ownershipIntent: OwnershipIntent,
  ) => void;
}) {
  const [value, setValue] = useState("");
  const [ownershipIntent, setOwnershipIntent] =
    useState<OwnershipIntent>("owned");
  const [parsing, setParsing] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Seed from the landing hero's inline starter (paste-to-start), then focus.
  useEffect(() => {
    const draft = window.sessionStorage.getItem("bp:join-draft");
    if (draft) {
      window.sessionStorage.removeItem("bp:join-draft");
      setValue(draft);
    }
    textareaRef.current?.focus();
  }, []);

  // Auto-resize textarea
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) {
      return;
    }
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = value.trim();
    if (!trimmed) {
      return;
    }

    setParseError(null);
    setParsing(true);

    try {
      const res = await fetch("/api/artifacts/parse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ input: trimmed }),
      });

      if (!res.ok) {
        const data = (await res.json()) as { error: string };
        setParseError(data.error ?? "Could not parse. Try a different format.");
        return;
      }

      const data = (await res.json()) as { artifact: ParsedArtifact };
      onArtifact(data.artifact, trimmed, ownershipIntent);
    } catch (err) {
      logger.error("Artifact parse failed:", err);
      setParseError("Network error. Check your connection and try again.");
    } finally {
      setParsing(false);
    }
  };

  return (
    <div className="grid gap-6 md:grid-cols-2 md:items-stretch md:gap-8">
      {/* Left: the input */}
      <div className="flex flex-col gap-5">
        <AuthHeader
          eyebrow="Step 1 of 2 · Show your work"
          title="What did you build?"
          description="Paste a repo, link, or doc — or just describe what you shipped. We'll shape it into a page you can inspect, publish, and send."
          className="mb-0"
        />

        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="flex flex-col gap-3"
        >
          <Textarea
            ref={textareaRef}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="paste a link, or describe what you shipped…"
            disabled={parsing}
            rows={4}
            className="min-h-[120px] text-[14px] focus-visible:border-success focus-visible:ring-success/30 disabled:opacity-60"
          />

          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant={ownershipIntent === "owned" ? "primary" : "secondary"}
              size="sm"
              onClick={() => setOwnershipIntent("owned")}
              aria-pressed={ownershipIntent === "owned"}
            >
              My project
            </Button>
            <Button
              type="button"
              variant={
                ownershipIntent === "contributed" ? "primary" : "secondary"
              }
              size="sm"
              onClick={() => setOwnershipIntent("contributed")}
              aria-pressed={ownershipIntent === "contributed"}
            >
              I contributed
            </Button>
          </div>

          {parseError && (
            <AuthAlert className="flex items-start gap-2">
              <AlertCircle
                className="mt-0.5 size-3.5 shrink-0 text-destructive"
                strokeWidth={1.5}
              />
              <p>{parseError}</p>
            </AuthAlert>
          )}

          <AuthSubmitButton
            aria-label={parsing ? "Parsing project" : "Continue"}
            disabled={!value.trim() || parsing}
            isLoading={parsing}
            loadingLabel={<ParsingDots />}
          >
            Continue
          </AuthSubmitButton>
        </form>

        <p className="text-[12px] text-foreground-secondary">
          No repo, GitHub, or payment required.
        </p>
      </div>

      {/* Right: the page taking shape as you type */}
      <LiveWorkPreview input={value} />
    </div>
  );
}
