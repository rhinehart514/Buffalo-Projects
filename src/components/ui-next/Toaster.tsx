"use client";

import { useTheme } from "next-themes";
import type { ComponentProps } from "react";
import { Toaster as Sonner } from "sonner";

type ToasterProps = ComponentProps<typeof Sonner>;

const Toaster = ({ ...props }: ToasterProps) => {
  const themeState = useTheme();
  const theme: ToasterProps["theme"] =
    themeState.theme === "dark" ||
    themeState.theme === "light" ||
    themeState.theme === "system"
      ? themeState.theme
      : "system";

  return (
    <Sonner
      {...props}
      theme={theme}
      className="toaster group"
      toastOptions={{
        classNames: {
          toast:
            "group toast group-[.toaster]:bg-glass-fill group-[.toaster]:text-foreground group-[.toaster]:border-glass-border group-[.toaster]:shadow-lg",
          description: "group-[.toast]:text-foreground-secondary",
          actionButton:
            "group-[.toast]:bg-primary group-[.toast]:text-primary-foreground",
          cancelButton:
            "group-[.toast]:bg-glass-fill-elevated group-[.toast]:text-foreground-secondary",
        },
      }}
    />
  );
};

export { Toaster };
