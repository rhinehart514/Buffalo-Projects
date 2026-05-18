"use client";

import { AnimatePresence, m } from "framer-motion";
import { ArrowRight, Bot, Check, ChevronDown, Paperclip } from "lucide-react";
import {
  forwardRef,
  useCallback,
  useEffect,
  useId,
  useRef,
  type ComponentPropsWithoutRef,
  type KeyboardEvent,
  type ReactNode,
} from "react";

import { Button } from "./Button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "./DropdownMenu";
import { Textarea } from "./Input";

import { ANIMATIONS } from "@/lib/animations";
import { cn } from "@/lib/utils";

export type ComposerModel = {
  id: string;
  label: string;
  icon?: ReactNode;
  description?: string;
};

export const DEFAULT_COMPOSER_MODELS: ComposerModel[] = [
  { id: "coach", label: "Coach", icon: <Bot aria-hidden className="size-4" /> },
  {
    id: "builder",
    label: "Builder",
    icon: <Bot aria-hidden className="size-4" />,
  },
  {
    id: "reviewer",
    label: "Reviewer",
    icon: <Bot aria-hidden className="size-4" />,
  },
];

type UseAutoResizeTextareaProps = {
  minHeight: number;
  maxHeight?: number;
};

export function useAutoResizeTextarea({
  minHeight,
  maxHeight,
}: UseAutoResizeTextareaProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const adjustHeight = useCallback(
    (reset?: boolean) => {
      const textarea = textareaRef.current;

      if (!textarea) {
        return;
      }

      textarea.style.height = `${minHeight}px`;

      if (reset) {
        return;
      }

      const height = Math.max(
        minHeight,
        Math.min(textarea.scrollHeight, maxHeight ?? Number.POSITIVE_INFINITY),
      );

      textarea.style.height = `${height}px`;
    },
    [maxHeight, minHeight],
  );

  useEffect(() => {
    adjustHeight(true);
  }, [adjustHeight]);

  useEffect(() => {
    const handleResize = () => adjustHeight();

    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [adjustHeight]);

  return { textareaRef, adjustHeight };
}

export interface ComposerProps extends Omit<
  ComponentPropsWithoutRef<"form">,
  "onSubmit"
> {
  value: string;
  onValueChange: (value: string) => void;
  onSubmit: (value: string, model?: ComposerModel) => void;
  placeholder?: string;
  models?: ComposerModel[];
  selectedModelId?: string;
  onModelChange?: (model: ComposerModel) => void;
  hideModelSelector?: boolean;
  isSubmitting?: boolean;
  disabled?: boolean;
  allowAttachments?: boolean;
  attachmentAccept?: string;
  onAttachFiles?: (files: FileList) => void;
  leadingControls?: ReactNode;
  trailingControls?: ReactNode;
  minHeight?: number;
  maxHeight?: number;
  textareaId?: string;
}

export const Composer = forwardRef<HTMLFormElement, ComposerProps>(
  (
    {
      value,
      onValueChange,
      onSubmit,
      placeholder = "What should we work on?",
      models = DEFAULT_COMPOSER_MODELS,
      selectedModelId,
      onModelChange,
      hideModelSelector = false,
      isSubmitting = false,
      disabled = false,
      allowAttachments = true,
      attachmentAccept,
      onAttachFiles,
      leadingControls,
      trailingControls,
      minHeight = 76,
      maxHeight = 300,
      textareaId,
      className,
      ...props
    },
    ref,
  ) => {
    const generatedId = useId();
    const fileInputRef = useRef<HTMLInputElement>(null);
    const { textareaRef, adjustHeight } = useAutoResizeTextarea({
      minHeight,
      maxHeight,
    });
    const selectedModel =
      models.find((model) => model.id === selectedModelId) ?? models[0];
    const canSubmit = value.trim().length > 0 && !disabled && !isSubmitting;

    const submitValue = useCallback(() => {
      if (!canSubmit) {
        return;
      }

      onSubmit(value.trim(), selectedModel);
      adjustHeight(true);
    }, [adjustHeight, canSubmit, onSubmit, selectedModel, value]);

    const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
      if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();
        submitValue();
      }
    };

    return (
      <form
        ref={ref}
        className={cn(
          "rounded-shell bg-surface-elevated p-1.5 shadow-xl",
          "ring-1 ring-glass-border transition-[box-shadow,background-color] duration-200",
          "focus-within:bg-surface-elevated focus-within:shadow-2xl focus-within:ring-primary/20",
          className,
        )}
        onSubmit={(event) => {
          event.preventDefault();
          submitValue();
        }}
        {...props}
      >
        <div className="overflow-hidden rounded-overlay bg-surface-elevated">
          <Textarea
            ref={textareaRef}
            id={textareaId ?? `composer-${generatedId}`}
            value={value}
            disabled={disabled}
            placeholder={placeholder}
            className={cn(
              "min-h-[76px] rounded-none border-0 bg-transparent px-4 py-3 shadow-none",
              "text-[15px] leading-6 placeholder:text-foreground-secondary/55",
              "focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary/25 focus-visible:ring-offset-0",
            )}
            style={{ minHeight, maxHeight }}
            onKeyDown={handleKeyDown}
            onChange={(event) => {
              onValueChange(event.target.value);
              adjustHeight();
            }}
          />

          <div className="flex min-h-14 flex-col items-stretch justify-between gap-2 border-t border-glass-border px-3 py-2 sm:flex-row sm:items-center sm:gap-3">
            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
              {selectedModel && !hideModelSelector && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={disabled || models.length < 2}
                      className="min-w-0 rounded-control px-2"
                    >
                      <AnimatePresence initial={false} mode="wait">
                        <m.span
                          key={selectedModel.id}
                          className="inline-flex min-w-0 items-center gap-1.5"
                          initial={{ opacity: 0, y: -4, filter: "blur(4px)" }}
                          animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                          exit={{ opacity: 0, y: 4, filter: "blur(4px)" }}
                          transition={ANIMATIONS.transition.micro}
                        >
                          <span className="inline-flex shrink-0">
                            {selectedModel.icon ?? (
                              <Bot aria-hidden className="size-4" />
                            )}
                          </span>
                          <span className="truncate">
                            {selectedModel.label}
                          </span>
                          {models.length > 1 && (
                            <ChevronDown
                              aria-hidden
                              className="size-3.5 shrink-0 opacity-50"
                            />
                          )}
                        </m.span>
                      </AnimatePresence>
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start" className="min-w-48">
                    {models.map((model) => (
                      <DropdownMenuItem
                        key={model.id}
                        className="flex items-center justify-between gap-3"
                        onSelect={() => onModelChange?.(model)}
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <span className="inline-flex shrink-0">
                            {model.icon ?? (
                              <Bot aria-hidden className="size-4" />
                            )}
                          </span>
                          <span className="min-w-0">
                            <span className="block truncate">
                              {model.label}
                            </span>
                            {model.description && (
                              <span className="block truncate text-xs text-foreground-secondary">
                                {model.description}
                              </span>
                            )}
                          </span>
                        </span>
                        {model.id === selectedModel.id && (
                          <Check
                            aria-hidden
                            className="size-4 shrink-0 text-primary"
                          />
                        )}
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
              )}

              {allowAttachments && (
                <>
                  <input
                    ref={fileInputRef}
                    type="file"
                    className="sr-only"
                    accept={attachmentAccept}
                    multiple
                    tabIndex={-1}
                    onChange={(event) => {
                      if (event.target.files?.length) {
                        onAttachFiles?.(event.target.files);
                      }
                    }}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    disabled={disabled}
                    aria-label="Attach files"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Paperclip aria-hidden />
                  </Button>
                </>
              )}

              {leadingControls}
            </div>

            <div className="flex items-center gap-2">
              {trailingControls}
              <Button
                type="submit"
                size="icon"
                aria-label="Send message"
                disabled={!canSubmit}
                isLoading={isSubmitting}
              >
                {!isSubmitting && <ArrowRight aria-hidden />}
              </Button>
            </div>
          </div>
        </div>
      </form>
    );
  },
);

Composer.displayName = "Composer";
