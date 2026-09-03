import type { ReactNode } from "react";

import { Card, CardMeta, type CardProps } from "@/components/ui/Card";
import { Check } from "@/icons";
import { cn } from "@/lib/utils";

export interface ProofLedgerRow {
  key: string;
  glyph: ReactNode;
  primary: ReactNode;
  secondary?: ReactNode;
  verified?: boolean;
  trailing?: ReactNode;
}

export interface ProofLedgerGroup {
  key: string;
  label: ReactNode;
  rows: ProofLedgerRow[];
}

export interface ProofLedgerCardProps extends Omit<CardProps, "children"> {
  groups: ProofLedgerGroup[];
}

/** A sectioned, authoritative record of vouches and evidence. */
export function ProofLedgerCard({
  groups,
  variant = "proof",
  radius = "lg",
  className,
  ...props
}: ProofLedgerCardProps) {
  return (
    <Card
      variant={variant}
      padding="none"
      radius={radius}
      className={className}
      {...props}
    >
      {groups.map((group, groupIndex) => (
        <div
          key={group.key}
          className={cn(groupIndex > 0 && "border-t border-border")}
        >
          <CardMeta className="px-5 pb-1 pt-4">{group.label}</CardMeta>
          <div>
            {group.rows.map((row) => (
              <div
                key={row.key}
                data-slot="ledger-row"
                className="flex items-center gap-3 px-5 py-3.5"
              >
                <span className="relative shrink-0">
                  <span className="flex size-9 items-center justify-center overflow-hidden rounded-full border border-border bg-card">
                    {row.glyph}
                  </span>
                  {row.verified ? (
                    <span className="absolute -bottom-0.5 -right-0.5 flex size-4 items-center justify-center rounded-full bg-background text-success">
                      <Check aria-label="Verified" className="size-3" />
                    </span>
                  ) : null}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-foreground">
                    {row.primary}
                  </p>
                  {row.secondary ? (
                    <p className="truncate text-xs text-muted-foreground">
                      {row.secondary}
                    </p>
                  ) : null}
                </div>
                {row.trailing ? (
                  <div className="shrink-0">{row.trailing}</div>
                ) : null}
              </div>
            ))}
          </div>
        </div>
      ))}
    </Card>
  );
}
