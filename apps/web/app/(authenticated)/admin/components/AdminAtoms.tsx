import type { ReactNode } from "react";

import type { BuilderItem } from "../types";

import { cn } from "@/lib/utils";

export const ADMIN_PANEL_CLASS =
  "rounded-2xl border border-glass-border bg-surface-elevated p-5 shadow-inner";
export const ADMIN_ROW_CLASS =
  "rounded-xl border border-glass-border bg-background px-4 py-3";
export const ADMIN_MUTED_TAG_CLASS =
  "rounded-md border border-glass-border bg-surface-elevated px-2 py-1";

export function CountTile({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: "warning" | "success" | "destructive";
}) {
  const toneClass =
    tone === "warning"
      ? "text-warning"
      : tone === "success"
        ? "text-success"
        : "text-destructive";
  return (
    <div className="rounded-2xl border border-glass-border bg-background p-4">
      <p className={cn("text-2xl font-bold", toneClass)}>{value}</p>
      <p className="mt-1 text-[11px] font-medium uppercase tracking-[1px] text-foreground-secondary">
        {label}
      </p>
    </div>
  );
}

export function IconAction({
  label,
  onClick,
  icon,
  destructive = false,
}: {
  label: string;
  onClick: () => void;
  icon: ReactNode;
  destructive?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={cn(
        "inline-flex h-9 w-9 items-center justify-center rounded-md text-foreground-secondary transition-colors",
        destructive
          ? "hover:bg-destructive/10 hover:text-destructive"
          : "hover:bg-glass-fill-elevated hover:text-foreground",
      )}
    >
      {icon}
    </button>
  );
}

export function builderVisibilityLabel(builder: BuilderItem): string {
  if (builder.privacy === "link") {
    return "Link-only";
  }
  if (builder.privacy === "public") {
    return builder.showInDirectory === false ? "Public, unlisted" : "Public";
  }
  if (builder.privacy === "encrypted") {
    return "Encrypted";
  }
  return "Private";
}

export function builderVouchPolicy(builder: BuilderItem): string {
  return builder.openTo?.includes("feedback") ? "Open" : "Approved only";
}

export function formatTimestamp(iso: string | null): string {
  if (!iso) {
    return "";
  }
  try {
    return new Date(iso).toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}
