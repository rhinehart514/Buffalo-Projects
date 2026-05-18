"use client";

import { AnimatePresence, m } from "framer-motion";
import { Mic, Square } from "lucide-react";
import type { ComponentPropsWithoutRef } from "react";
import { useEffect, useMemo, useState } from "react";

import { cn } from "@/lib/utils";

interface VoiceInputProps extends ComponentPropsWithoutRef<"div"> {
  onStart?: () => void;
  onStop?: () => void;
  label?: string;
}

const barHeights = [6, 10, 15, 8, 18, 12, 20, 9, 16, 11, 14, 7];

const formatTime = (seconds: number) => {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins.toString().padStart(2, "0")}:${secs
    .toString()
    .padStart(2, "0")}`;
};

export function VoiceInput({
  className,
  onStart,
  onStop,
  label = "Voice log",
  ...props
}: VoiceInputProps) {
  const [listening, setListening] = useState(false);
  const [time, setTime] = useState(0);

  useEffect(() => {
    if (!listening) {
      setTime(0);
      onStop?.();
      return undefined;
    }

    onStart?.();
    const intervalId = window.setInterval(() => {
      setTime((current) => current + 1);
    }, 1000);

    return () => window.clearInterval(intervalId);
  }, [listening, onStart, onStop]);

  const waveform = useMemo(
    () =>
      barHeights.map((height, index) => (
        <m.span
          key={`${height}-${index}`}
          className="w-0.5 rounded-full bg-primary"
          initial={{ height: 4, opacity: 0.45 }}
          animate={
            listening
              ? {
                  height: [4, height, Math.max(5, height - 4), 4],
                  opacity: [0.45, 1, 0.7, 0.45],
                }
              : { height: 4, opacity: 0.35 }
          }
          transition={{
            duration: 0.9,
            repeat: listening ? Infinity : 0,
            delay: index * 0.045,
            ease: "easeInOut",
          }}
        />
      )),
    [listening],
  );

  return (
    <div className={cn("inline-flex flex-col gap-2", className)} {...props}>
      <m.button
        type="button"
        aria-pressed={listening}
        aria-label={listening ? "Stop voice log" : "Start voice log"}
        className={cn(
          "group inline-flex min-h-12 items-center rounded-full border px-2 pr-4",
          "border-glass-border bg-background text-foreground shadow-2xl shadow-black/20",
          "transition-[background-color,border-color,box-shadow,opacity] duration-200",
          "hover:border-glass-border-hover hover:bg-glass-fill-elevated",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/45 focus-visible:ring-offset-2 focus-visible:ring-offset-background",
          listening && "border-primary/30 bg-primary/10 shadow-primary/10",
        )}
        layout
        onClick={() => setListening((current) => !current)}
        transition={{ layout: { duration: 0.28, ease: "easeOut" } }}
        whileTap={{ scale: 0.97 }}
      >
        <span
          className={cn(
            "flex size-9 shrink-0 items-center justify-center rounded-full",
            listening
              ? "bg-primary text-primary-foreground"
              : "bg-foreground text-background",
          )}
        >
          {listening ? (
            <m.span
              animate={{ rotate: [0, 90, 180, 270, 360] }}
              transition={{
                duration: 1.8,
                repeat: Infinity,
                ease: "linear",
              }}
            >
              <Square aria-hidden className="size-3.5 fill-current" />
            </m.span>
          ) : (
            <Mic aria-hidden className="size-4" />
          )}
        </span>
        <span className="ml-3 text-sm font-medium">{label}</span>
        <AnimatePresence initial={false}>
          {listening && (
            <m.span
              className="ml-3 inline-flex items-center gap-3 overflow-hidden"
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: "auto", opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              transition={{ duration: 0.24, ease: "easeOut" }}
            >
              <span className="flex h-6 items-center gap-0.5">{waveform}</span>
              <span className="w-10 text-center text-xs tabular-nums text-foreground-secondary">
                {formatTime(time)}
              </span>
            </m.span>
          )}
        </AnimatePresence>
      </m.button>
      <p className="text-xs text-foreground-secondary">
        Capture raw work, source notes, or feature ideas without leaving flow.
      </p>
    </div>
  );
}
