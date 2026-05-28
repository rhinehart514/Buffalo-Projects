"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";

import { ParsingDots } from "./JoinShared";

import {
  AuthAlert,
  AuthHeader,
  AuthSubmitButton,
} from "@/components/auth/FocusShell";
import { Textarea } from "@/components/ui-next";
import { AlertCircle } from "@/icons";
import type { ParsedArtifact } from "@/services/artifactParserService";
import { logger } from "@/utils/logger";

export function JoinProjectInputStep({
  onArtifact,
}: {
  onArtifact: (artifact: ParsedArtifact, raw: string) => void;
}) {
  const [value, setValue] = useState("");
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
      onArtifact(data.artifact, trimmed);
    } catch (err) {
      logger.error("Artifact parse failed:", err);
      setParseError("Network error. Check your connection and try again.");
    } finally {
      setParsing(false);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <AuthHeader
        eyebrow="Step 1 of 2 · Show your work"
        title="What did you build?"
        description="Paste a repo, live URL, doc, workflow, or plain description. Buffalo will structure it into a page you can inspect, publish, and send."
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
          placeholder="Paste a repo, live URL, doc, or describe the project..."
          disabled={parsing}
          rows={3}
          className="min-h-[88px] text-[14px] disabled:opacity-60"
        />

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
          aria-label={parsing ? "Parsing project" : "Preview project"}
          disabled={!value.trim() || parsing}
          isLoading={parsing}
          loadingLabel={<ParsingDots />}
        >
          Preview project
        </AuthSubmitButton>
      </form>

      <div className="text-center">
        <p className="text-[13px] text-foreground-secondary">
          Plain descriptions work here too. No repo, GitHub, or payment
          required.
        </p>
      </div>
    </div>
  );
}
