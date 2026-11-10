/**
 * Toaster (sonner) — quiet, transient feedback.
 *
 * Bottom-right, auto-dismiss. success / error / info carry a
 * tinted leading icon only; the toast surface itself stays neutral (blue is
 * rationed — done/live only). No pulse, no looping affordance: a toast marks
 * one real event, then leaves.
 *
 * The toast surface (opaque fill, one shadow, radius) comes from the shared
 * `[data-sonner-toast]` rule in the global styles; status icons use
 * the `success` / `destructive` / `foreground-secondary` channels.
 */

"use client";

import { useTheme } from "next-themes";
import type { ComponentProps } from "react";
import { Toaster as Sonner } from "sonner";

import { cn } from "@/lib/utils";

type ToasterProps = ComponentProps<typeof Sonner>;

const Toaster = ({ className, ...props }: ToasterProps) => {
  const themeState = useTheme();
  const theme: ToasterProps["theme"] =
    themeState.theme === "dark" ||
    themeState.theme === "light" ||
    themeState.theme === "system"
      ? themeState.theme
      : "system";

  return (
    <Sonner
      data-slot="toaster"
      position="bottom-right"
      duration={4000}
      theme={theme}
      className={cn("toaster group", className)}
      toastOptions={{
        classNames: {
          toast:
            "group toast group-[.toaster]:text-foreground group-[.toaster]:transition-[transform,opacity] group-[.toaster]:duration-[var(--bp-motion-micro)] group-[.toaster]:ease-[var(--bp-ease-enter)] motion-reduce:transition-none",
          title: "group-[.toast]:text-sm group-[.toast]:font-medium",
          description: "group-[.toast]:text-foreground-secondary",
          actionButton:
            "group-[.toast]:h-auto group-[.toast]:rounded-control group-[.toast]:bg-foreground group-[.toast]:px-6 group-[.toast]:text-background",
          cancelButton:
            "group-[.toast]:h-auto group-[.toast]:rounded-control group-[.toast]:bg-transparent group-[.toast]:px-6 group-[.toast]:text-foreground-secondary",
          // Status tones live on the leading icon only — the surface stays
          // neutral. Blue (success channel) = done; red = error; neutral = info.
          success: "group-[.toast]:[&_[data-icon]]:text-success",
          error: "group-[.toast]:[&_[data-icon]]:text-destructive",
          info: "group-[.toast]:[&_[data-icon]]:text-foreground-secondary",
        },
      }}
      {...props}
    />
  );
};

export { Toaster };
