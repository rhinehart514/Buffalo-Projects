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
          <div className="flex flex-col">
            <CheckCircle2
              size={24}
              strokeWidth={1.5}
              className="text-success"
              aria-hidden
            />
            <h1 className="mt-4 font-sans text-[22px] font-bold text-foreground">
              Your vouch is on their page.
            </h1>
            <p className="mt-2 text-[14px] leading-relaxed text-foreground-secondary">
              {builderName
                ? `${builderName} will see it the next time they open Buffalo Projects.`
                : "They will see it the next time they open Buffalo Projects."}
            </p>
            {publicPageUrl && (
              <Button asChild block size="md" className="mt-5">
                <Link href={publicPageUrl}>
                  View {projectName ? "the project page" : "their profile"}
                </Link>
              </Button>
            )}

            <div className="my-6 h-px w-full bg-glass-border" />

            {/* Conversion block — only path to convert voucher → user. */}
            <div className="rounded-2xl border border-primary/10 bg-glass-fill-elevated p-5 shadow-2xl shadow-primary/5">
              <p
                className="font-sans text-[11px] font-bold uppercase text-primary"
                style={{
                  letterSpacing: "1px",
                }}
              >
                Turn your real student projects into dense, sendable pages that
                make people actually believe you built something
              </p>
              <h2 className="mt-2 font-sans text-[16px] font-semibold text-foreground">
                Build your own profile. Make the work credible.
              </h2>
              <p className="mt-1.5 text-[13px] leading-relaxed text-foreground-secondary">
                Log your work, collect vouches, and send project pages people
                can inspect and act on.
              </p>
              <Button asChild block size="md" className="mt-4">
                <Link href="/signup">Start building</Link>
              </Button>
              <p className="mt-3 text-center text-[12px] text-foreground-tertiary">
                Free. No credit card.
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
