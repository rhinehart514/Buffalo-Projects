"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";

import { ParsingDots } from "./JoinShared";

import {
  AuthAlert,
  AuthEyebrow,
  AuthSubmitButton,
  AuthTextLink,
} from "@/components/auth/FocusShell";
import { Surface } from "@/components/ui-next";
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
    <div className="space-y-5">
      <div className="space-y-1.5">
        <AuthEyebrow>Step 1 of 2 · Drop a project</AuthEyebrow>
        <h1 className="text-[22px] font-semibold tracking-normal text-foreground">
          What did you build?
        </h1>
        <p className="text-[13px] text-foreground-secondary">
          Paste a repo, live URL, doc, workflow, or plain description. Buffalo
          will structure it into a project page you can inspect, publish, and
          send.
        </p>
      </div>

      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
        <Surface
          variant="panel"
          radius="md"
          padding="none"
          className="transition-colors focus-within:border-glass-border-hover"
        >
          <textarea
            ref={textareaRef}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="Paste a repo, live URL, doc, or describe the project..."
            disabled={parsing}
            rows={3}
            className="block w-full resize-none bg-transparent px-4 py-3.5 text-[14px] text-foreground placeholder:text-foreground-secondary/60 outline-none disabled:opacity-60"
            style={{ minHeight: "88px" }}
          />
        </Surface>

        {parseError && (
          <AuthAlert className="flex items-start gap-2">
            <AlertCircle
              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-destructive"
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
        <AuthTextLink href="/signup" className="text-[13px]">
          I need to describe it manually &rarr;
        </AuthTextLink>
      </div>
    </div>
  );
}
