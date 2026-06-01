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
            "group toast group-[.toaster]:bg-card group-[.toaster]:text-foreground group-[.toaster]:border-border group-[.toaster]:shadow-sm",
          description: "group-[.toast]:text-foreground-secondary",
          actionButton:
            "group-[.toast]:bg-foreground group-[.toast]:text-background",
          cancelButton:
            "group-[.toast]:border group-[.toast]:border-border group-[.toast]:bg-transparent group-[.toast]:text-foreground-secondary",
        },
      }}
    />
  );
};

export { Toaster };
