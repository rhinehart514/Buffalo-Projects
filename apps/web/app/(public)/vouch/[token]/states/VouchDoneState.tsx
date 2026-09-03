"use client";

import { m, useReducedMotion } from "motion/react";
import Link from "next/link";
import type { ReactNode } from "react";

import { Card, Shell } from "../VouchShell";

import { ButtonLink } from "@/components/ui/Button";
import { CheckCircle2 } from "@/icons";
import { ANIMATIONS } from "@/lib/animations";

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
  const reduce = useReducedMotion() ?? false;

  return (
    <Shell glow={glow}>
      <m.div
        role="status"
        aria-live="assertive"
        variants={ANIMATIONS.emphasize.resolve(reduce)}
        initial="initial"
        animate="animate"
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
              <ButtonLink
                render={<Link href={publicPageUrl} />}
                className="w-full"
                size="md"
              >
                View {projectName ? "the project page" : "their profile"}
              </ButtonLink>
            )}

            <div className="h-px w-full bg-border" />

            {/* Conversion block — only path to convert voucher → user. */}
            <div className="flex flex-col gap-3">
              <div className="flex flex-col gap-1.5">
                <p className="eyebrow-strong text-foreground-tertiary">
                  Build a public work page with vouches
                </p>
                <p className="font-sans text-[16px] font-semibold text-foreground">
                  Show what you shipped.
                </p>
                <p className="text-[13px] leading-relaxed text-foreground-secondary">
                  Log shipped work, collect vouches, and share the page.
                </p>
              </div>
              <ButtonLink
                render={<Link href="/join" />}
                className="w-full"
                size="md"
              >
                Start building
              </ButtonLink>
              <p className="text-center text-[12px] text-foreground-tertiary">
                3 minutes to set up.
              </p>
            </div>
          </div>
        </Card>
      </m.div>

      <p className="mt-4 text-center text-[12px] text-foreground-tertiary">
        Buffalo Projects · Vouches appear on their public page
      </p>
    </Shell>
  );
}
