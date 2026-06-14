"use client";

import { CheckCircle2 } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { Card, Shell } from "../VouchShell";

import { Button } from "@/components/ui-next";

interface Props {
  glow: ReactNode;
  builderName: string | null;
  projectName: string | null;
  publicPageUrl: string | null;
}

export function VouchDoneState({
  glow,
  builderName,
  projectName,
  publicPageUrl,
}: Props) {
  return (
    <Shell glow={glow}>
      <div
        role="status"
        aria-live="assertive"
        className="animate-vouch-success"
      >
        <Card>
          <div className="flex flex-col gap-4">
            <CheckCircle2
              size={24}
              strokeWidth={1.5}
              className="text-success"
              aria-hidden
            />
            <div className="flex flex-col gap-2">
              <h1 className="font-sans text-[22px] font-bold text-foreground">
                Your vouch is on their page.
              </h1>
              <p className="text-[14px] leading-relaxed text-foreground-secondary">
                {builderName
                  ? `${builderName} will see it the next time they open Buffalo Projects.`
                  : "They will see it the next time they open Buffalo Projects."}
              </p>
            </div>
            {publicPageUrl && (
              <Button asChild block size="md">
                <Link href={publicPageUrl}>
                  View {projectName ? "the project page" : "their profile"}
                </Link>
              </Button>
            )}

            <div className="h-px w-full bg-border" />

            {/* Conversion block — only path to convert voucher → user. */}
            <div className="flex flex-col gap-3">
              <div className="flex flex-col gap-1.5">
                <p className="eyebrow-strong text-foreground-tertiary">
                  Turn your work into a sendable page people can inspect and act
                  on — with vouches attached
                </p>
                <p className="font-sans text-[16px] font-semibold text-foreground">
                  Build your own record. Make the work credible.
                </p>
                <p className="text-[13px] leading-relaxed text-foreground-secondary">
                  Log what you shipped, collect vouches from people who saw it,
                  and send a page that shows the evidence.
                </p>
              </div>
              <Button asChild block size="md">
                <Link href="/join">Start building</Link>
              </Button>
              <p className="text-center text-[12px] text-foreground-tertiary">
                3 minutes to set up.
              </p>
            </div>
          </div>
        </Card>
      </div>

      <p className="mt-4 text-center text-[12px] text-foreground-tertiary">
        Buffalo Projects · Vouches are visible on their sendable project page
      </p>
    </Shell>
  );
}
