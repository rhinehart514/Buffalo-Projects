import type { ReactNode } from "react";

import type { BuilderItem } from "../types";

import { badgeVariants } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, cardVariants } from "@/components/ui/Card";
import { cn } from "@/lib/utils";

export const ADMIN_PANEL_CLASS = cardVariants({
  variant: "panel",
  padding: "md",
  radius: "lg",
});
export const ADMIN_ROW_CLASS = cardVariants({
  variant: "default",
  padding: "sm",
  radius: "lg",
});
export const ADMIN_MUTED_TAG_CLASS = badgeVariants({
  variant: "secondary",
  appearance: "light",
  size: "md",
});

export function CountTile({ label, value }: { label: string; value: number }) {
  // Calm register: stat counts are neutral ink. Blue is rationed to truth
  // (live/done/selected), never used to color an arbitrary category count.
  return (
    <Card variant="default" padding="sm" radius="lg" className="font-sans">
      <p className="text-2xl font-semibold tabular-nums text-foreground">
        {value}
      </p>
      <p className="mt-1 text-xs font-medium uppercase tracking-wide text-foreground-secondary">
        {label}
      </p>
    </Card>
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
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={cn(destructive && "text-destructive hover:bg-destructive/10")}
    >
      {icon}
    </Button>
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
