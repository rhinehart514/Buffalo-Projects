/**
 * SayToaster - the host for Say's corner-toast look (sonner).
 *
 * Bottom-right, auto-dismiss. success / error / info carry a
 * tinted leading icon only; the toast surface itself stays neutral (blue is
 * rationed — done/live only). No pulse, no looping affordance: a toast marks
 * one real event, then leaves.
 *
 * The toast surface (opaque fill, one shadow, radius) comes from the shared
 * `[data-sonner-toast]` rule in the global styles; status icons use
 * the `live` / `error` / `inverse` roles.
 */

"use client";

import { useTheme } from "next-themes";
import type { ComponentProps } from "react";
import { Toaster as Sonner } from "sonner";

import { cn } from "@/lib/utils";

type ToasterProps = ComponentProps<typeof Sonner>;

export function SayToaster({ className, ...props }: ToasterProps) {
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
            "group toast group-[.toaster]:text-inverse group-[.toaster]:transition-[transform,opacity] group-[.toaster]:duration-[var(--duration-micro)] group-[.toaster]:ease-[var(--ease-out)] motion-reduce:transition-none",
          title: "group-[.toast]:text-control group-[.toast]:font-medium",
          description: "group-[.toast]:text-inverse/70",
          actionButton:
            "group-[.toast]:h-auto group-[.toast]:rounded-control group-[.toast]:bg-inverse/12 group-[.toast]:px-3 group-[.toast]:text-inverse",
          cancelButton:
            "group-[.toast]:h-auto group-[.toast]:rounded-control group-[.toast]:bg-transparent group-[.toast]:px-3 group-[.toast]:text-inverse/70",
          // Status tones live on the leading icon only — the surface stays
          // neutral. Blue (success channel) = done; red = error; neutral = info.
          success: "group-[.toast]:[&_[data-icon]]:text-live",
          error: "group-[.toast]:[&_[data-icon]]:text-error",
          info: "group-[.toast]:[&_[data-icon]]:text-inverse/70",
        },
      }}
      {...props}
    />
  );
}
