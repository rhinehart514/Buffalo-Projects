"use client";

import { m, useReducedMotion } from "motion/react";
import Link from "next/link";
import type { ReactNode } from "react";

import { Card, Shell } from "../VouchShell";

import { useClipboard } from "@/components/common/useClipboard";
import { Button, ButtonLink } from "@/components/ui/Button";
import { CheckCircle2 } from "@/icons";
import { ANIMATIONS } from "@/lib/animations";

interface Props {
  glow: ReactNode;
  builderName: string | null;
  projectName: string | null;
  publicPageUrl: string | null;
  /** Where this witness can take the vouch back. Shown once; null if the server sent none. */
  takeBackPath: string | null;
}

export function VouchDoneState({
  glow,
  builderName,
  projectName,
  publicPageUrl,
  takeBackPath,
}: Props) {
  const reduce = useReducedMotion() ?? false;
  const { copied, copy } = useClipboard();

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
                  ? `${builderName} will see it the next time they open Buffalo Projects. It shows your name as you typed it, marked not confirmed.`
                  : "They will see it the next time they open Buffalo Projects. It shows your name as you typed it, marked not confirmed."}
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

            {takeBackPath ? (
              <div className="flex flex-col gap-3">
                <div className="flex flex-col gap-1.5">
                  <p className="eyebrow-strong text-foreground-tertiary">
                    Change your mind later
                  </p>
                  <p className="text-[13px] leading-relaxed text-foreground-secondary">
                    Keep this link. Opening it takes your vouch off their page
                    for good. We can&rsquo;t show it to you again.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="md"
                    onClick={() =>
                      void copy(
                        new URL(takeBackPath, window.location.origin).href,
                      )
                    }
                  >
                    {copied ? "Copied" : "Copy link"}
                  </Button>
                  <ButtonLink
                    render={<Link href={takeBackPath} />}
                    variant="ghost"
                    size="md"
                  >
                    Take it back now
                  </ButtonLink>
                </div>
              </div>
            ) : null}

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
        Buffalo Projects · Vouches appear on their public page, marked not
        confirmed
      </p>
    </Shell>
  );
}
