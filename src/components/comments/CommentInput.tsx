"use client";

import { AtSign, Eye, EyeOff, Send } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ChangeEvent, KeyboardEvent } from "react";

import { Badge } from "@/components/ui-next";
import { Button } from "@/components/ui-next";
import { Textarea } from "@/components/ui-next";
import { cn } from "@/lib/utils";
import { markdownToHtml } from "@/utils/markdown";
import {
  buildMentionSuggestions,
  detectActiveTrigger,
  indexMentionCandidates,
  type MentionSuggestion,
  findMentionedUserIds,
} from "@/utils/mentionParser";

const DEFAULT_MAX_LENGTH = 2000;

export interface CommentInputProps {
  onSubmit: (payload: {
    content: string;
    mentionIds: string[];
  }) => Promise<void>;
  isSubmitting?: boolean;
  mentionCandidates?: MentionSuggestion[];
  maxLength?: number;
  placeholder?: string;
}

export function CommentInput({
  onSubmit,
  isSubmitting = false,
  mentionCandidates = [],
  maxLength = DEFAULT_MAX_LENGTH,
  placeholder = "Share feedback, resources, or encouragement…",
}: CommentInputProps) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const [content, setContent] = useState("");
  const [isPreviewMode, setIsPreviewMode] = useState(false);
  const [activeTerm, setActiveTerm] = useState<string | null>(null);
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [focusedSuggestion, setFocusedSuggestion] = useState(0);

  const indexedCandidates = useMemo(
    () => indexMentionCandidates(mentionCandidates),
    [mentionCandidates],
  );

  const mentionSuggestions = useMemo(() => {
    if (activeTerm === null) {
      return [];
    }
    return buildMentionSuggestions(activeTerm, indexedCandidates);
  }, [activeTerm, indexedCandidates]);

  useEffect(() => {
    if (mentionSuggestions.length === 0) {
      setSuggestionsOpen(false);
      return;
    }
    setSuggestionsOpen(true);
    setFocusedSuggestion(0);
  }, [mentionSuggestions]);

  const insertMention = useCallback(
    (handle: string) => {
      const ref = textareaRef.current;
      if (!ref) {
        return;
      }

      const cursor = ref.selectionStart;
      const valueBeforeCursor = content.slice(0, cursor);
      const mentionStart = valueBeforeCursor.lastIndexOf("@");

      if (mentionStart === -1) {
        return;
      }

      const before = content.slice(0, mentionStart);
      const after = content.slice(cursor);
      const insertion = `@${handle} `;

      const nextValue = `${before}${insertion}${after}`;
      setContent(nextValue);

      const focusMention = () => {
        ref.focus();
        const nextCursor = mentionStart + insertion.length;
        ref.setSelectionRange(nextCursor, nextCursor);
      };

      if (
        typeof window !== "undefined" &&
        typeof window.requestAnimationFrame === "function"
      ) {
        window.requestAnimationFrame(focusMention);
      } else {
        focusMention();
      }
    },
    [content],
  );

  const handleSuggestionClick = (handle: string) => {
    insertMention(handle);
    setActiveTerm(null);
    setSuggestionsOpen(false);
  };

  const handleChange = (event: ChangeEvent<HTMLTextAreaElement>) => {
    const nextValue = event.target.value.slice(0, maxLength);
    setContent(nextValue);

    const cursor = event.target.selectionStart ?? nextValue.length;
    const term = detectActiveTrigger(nextValue, cursor);
    setActiveTerm(term);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (!suggestionsOpen || mentionSuggestions.length === 0) {
      return;
    }

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setFocusedSuggestion((prev) =>
        prev + 1 >= mentionSuggestions.length ? 0 : prev + 1,
      );
      return;
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();
      setFocusedSuggestion((prev) =>
        prev - 1 < 0 ? mentionSuggestions.length - 1 : prev - 1,
      );
      return;
    }

    if (event.key === "Enter") {
      if (activeTerm !== null) {
        event.preventDefault();
        const selected = mentionSuggestions[focusedSuggestion];
        if (selected) {
          insertMention(selected.handle);
          setActiveTerm(null);
          setSuggestionsOpen(false);
        }
      }
    }

    if (event.key === "Escape") {
      setActiveTerm(null);
      setSuggestionsOpen(false);
    }
  };

  const handleSubmit = async () => {
    const trimmed = content.trim();
    if (!trimmed) {
      return;
    }

    const mentionIds = findMentionedUserIds(trimmed, indexedCandidates);

    try {
      await onSubmit({
        content: trimmed,
        mentionIds,
      });

      setContent("");
      setIsPreviewMode(false);
      setActiveTerm(null);
      setSuggestionsOpen(false);
    } catch {
      // Surface errors via parent; no-op here
    }
  };

  const remaining = maxLength - content.length;
  const previewHtml = useMemo(() => markdownToHtml(content), [content]);

  return (
    <div className="space-y-3 rounded-3xl border border-white/10 bg-white/5 p-4 backdrop-blur">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs uppercase tracking-[0.24em] text-muted-foreground">
          <AtSign className="h-4 w-4" />
          Leave feedback
        </div>
        <div className="flex items-center gap-2">
          <Badge
            variant="outline"
            className={cn(
              "rounded-full border-white/10 bg-transparent text-[10px] uppercase tracking-[0.24em]",
              remaining < 0 && "border-red-500 text-red-400",
            )}
          >
            {remaining} chars left
          </Badge>
          <Button
            variant="ghost"
            size="icon"
            type="button"
            onClick={() => setIsPreviewMode((prev) => !prev)}
            className="h-8 w-8 rounded-full text-muted-foreground hover:text-foreground"
            aria-pressed={isPreviewMode}
            aria-label={isPreviewMode ? "Exit preview mode" : "Preview comment"}
          >
            {isPreviewMode ? (
              <EyeOff className="h-4 w-4" />
            ) : (
              <Eye className="h-4 w-4" />
            )}
          </Button>
        </div>
      </div>

      {isPreviewMode ? (
        <div className="min-h-[160px] rounded-2xl border border-white/10 bg-black/20 p-4 text-sm leading-6 text-muted-foreground">
          {previewHtml ? (
            <div
              className="prose prose-invert max-w-none text-sm leading-6 [&_code]:rounded [&_code]:bg-white/10 [&_code]:px-1 [&_code]:py-0.5 [&_code]:text-xs"
              dangerouslySetInnerHTML={{ __html: previewHtml }}
            />
          ) : (
            <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground/60">
              Preview your comment in markdown
            </p>
          )}
        </div>
      ) : (
        <div className="relative">
          <Textarea
            ref={textareaRef}
            value={content}
            onChange={handleChange}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            className="min-h-[160px] resize-none rounded-2xl border border-white/10 bg-black/20 text-sm text-muted-foreground focus-visible:ring-1 focus-visible:ring-primary"
            maxLength={maxLength}
          />

          {suggestionsOpen && mentionSuggestions.length > 0 ? (
            <div className="absolute bottom-2 left-2 z-10 w-56 rounded-xl border border-white/10 bg-black/90 p-2 shadow-lg">
              <div className="text-[10px] uppercase tracking-[0.24em] text-muted-foreground/70">
                Mention
              </div>
              <ul className="mt-2 space-y-1">
                {mentionSuggestions.map((suggestion, index) => (
                  <li key={suggestion.id}>
                    <button
                      type="button"
                      className={cn(
                        "flex w-full items-center justify-between rounded-lg px-2 py-2 text-left text-sm transition",
                        focusedSuggestion === index
                          ? "bg-white/10 text-foreground"
                          : "text-muted-foreground hover:bg-white/5",
                      )}
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => handleSuggestionClick(suggestion.handle)}
                    >
                      <span>{suggestion.displayName}</span>
                      <span className="text-xs text-muted-foreground/70">
                        @{suggestion.handle}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      )}

      <div className="flex items-center justify-end gap-2">
        <Button
          type="button"
          className="rounded-full px-5 uppercase tracking-[0.24em]"
          onClick={() => {
            setContent("");
            setIsPreviewMode(false);
          }}
          variant="ghost"
          disabled={isSubmitting || content.length === 0}
        >
          Clear
        </Button>
        <Button
          type="button"
          className="flex items-center gap-2 rounded-full px-5 uppercase tracking-[0.24em]"
          onClick={() => {
            void handleSubmit();
          }}
          disabled={
            isSubmitting || content.trim().length === 0 || remaining < 0
          }
        >
          <Send className="h-4 w-4 shrink-0" />
          <span className="whitespace-nowrap">Post</span>
        </Button>
      </div>
    </div>
  );
}
