"use client";

import type { ReactNode } from "react";

import { FormPage } from "@/components/patterns/FormPage";
import { Plate } from "@/components/ui/Plate";
import { Link2Off } from "@/icons";

/** The vouch pages are the Form layout: one task in one focused column. */
export function Shell({ children }: { children: ReactNode }) {
  return <FormPage width="narrow">{children}</FormPage>;
}

export function Card({ children }: { children: ReactNode }) {
  return (
    <Plate radius="lg" padding="xl">
      {children}
    </Plate>
  );
}

export function MessageState({
  title,
  children,
  action,
}: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <Shell>
      <Card>
        <div className="flex flex-col items-center gap-4 text-center">
          <Link2Off
            size={24}
            strokeWidth={1.5}
            className="text-ink-3"
            aria-hidden
          />
          <div className="flex flex-col gap-2">
            <h1 className="font-sans text-title font-medium text-ink">
              {title}
            </h1>
            <p className="max-w-sm text-body leading-body text-ink-2">
              {children}
            </p>
          </div>
          {action}
        </div>
      </Card>
    </Shell>
  );
}
