"use client";

import { CheckCircle2 } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { Card, Shell } from "../VouchShell";

import {
  Button,
  Card as SystemCard,
  CardContent,
  CardDescription,
  CardHeader,
  CardMeta,
  CardTitle,
} from "@/components/ui-next";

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
            <SystemCard variant="note" radius="lg" padding="lg">
              <CardHeader>
                <CardMeta>
                  Turn your real student projects into dense, sendable pages
                  that make people actually believe you built something
                </CardMeta>
                <CardTitle className="text-[16px]">
                  Build your own profile. Make the work credible.
                </CardTitle>
                <CardDescription className="text-[13px] leading-relaxed">
                  Log your work, collect vouches, and send project pages people
                  can inspect and act on.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button asChild block size="md">
                  <Link href="/signup">Start building</Link>
                </Button>
                <p className="mt-3 text-center text-[12px] text-foreground-tertiary">
                  Free. No credit card.
                </p>
              </CardContent>
            </SystemCard>
          </div>
        </Card>
      </div>

      <p className="mt-4 text-center text-[12px] text-foreground-tertiary">
        Buffalo Projects · Vouches are visible on their sendable project page
      </p>
    </Shell>
  );
}
