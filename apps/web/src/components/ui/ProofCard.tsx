import { Check } from "lucide-react";
import type { ReactNode } from "react";

import { Card, type CardProps } from "./Card";

import { cn } from "@/lib/utils";

export interface ProofCardProps extends Omit<CardProps, "title" | "children"> {
  sourceIcon: ReactNode;
  owner?: ReactNode;
  title: ReactNode;
  verified?: boolean;
  description?: ReactNode;
  facts?: ReactNode;
  timestamp?: ReactNode;
  trend?: ReactNode;
}

/** One inspectable piece of evidence with source, claim, and proof facts. */
export function ProofCard({
  sourceIcon,
  owner,
  title,
  verified = false,
  description,
  facts,
  timestamp,
  trend,
  variant = "evidence",
  padding = "md",
  radius = "lg",
  className,
  ...props
}: ProofCardProps) {
  return (
    <Card
      variant={variant}
      padding={padding}
      radius={radius}
      className={className}
      {...props}
    >
      <div className="flex gap-3.5">
        <span
          data-slot="proof-source"
          className="flex size-9 shrink-0 items-center justify-center rounded-input bg-foreground/[0.05] text-foreground-secondary"
        >
          {sourceIcon}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <p className="min-w-0 truncate text-sm">
              {owner ? (
                <span className="text-muted-foreground">{owner} / </span>
              ) : null}
              <span className="font-semibold text-foreground">{title}</span>
            </p>
            {verified ? (
              <Check
                aria-label="Verified"
                className="size-3.5 shrink-0 text-success"
              />
            ) : null}
          </div>
          {description ? (
            <p className="mt-1.5 line-clamp-2 text-sm leading-6 text-foreground-secondary">
              {description}
            </p>
          ) : null}
          {facts || timestamp || trend ? (
            <div className="mt-3.5 flex items-center gap-3 text-xs text-muted-foreground">
              {facts ? <span>{facts}</span> : null}
              {timestamp ? <span className="ml-auto">{timestamp}</span> : null}
              {trend ? (
                <span className={cn(timestamp ? "" : "ml-auto")}>{trend}</span>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </Card>
  );
}
