"use client";

import {
  ArrowUpRight,
  CheckCircle2,
  CircleDot,
  Send,
} from "lucide-react";
import Link from "next/link";

import {
  Badge,
  Button,
  Card,
  CardDescription,
  CardHeader,
  CardMeta,
  CardTitle,
  Surface,
} from "@/components/ui-next";
import type { Project } from "@/types/domain";

export type PacketPathStep = {
  id: string;
  label: string;
  detail: string;
  href: string;
  state: "ready" | "active" | "waiting";
};

function packetPathStateLabel(state: PacketPathStep["state"]) {
  if (state === "ready") {
    return "Ready";
  }
  if (state === "active") {
    return "Next";
  }
  return "Waiting";
}

function packetPathStateVariant(state: PacketPathStep["state"]) {
  if (state === "ready") {
    return "success";
  }
  if (state === "active") {
    return "primary";
  }
  return "secondary";
}

export function PacketPathPanel({
  project,
  steps,
  nextAction,
  primaryHref,
}: {
  project: Project | undefined;
  steps: PacketPathStep[];
  nextAction: string;
  primaryHref: string;
}) {
  return (
    <Surface variant="panel" radius="xl" padding="lg">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-[16px] font-semibold text-foreground">
            Receipt loop
          </h2>
          <p className="mt-1 max-w-[680px] text-sm leading-6 text-foreground-secondary">
            {project
              ? `Receipts are compounding into ${project.title}.`
              : "Start with one shipped thing, then make it believable enough to send."}
          </p>
        </div>
        <Button asChild size="sm" rightIcon={<ArrowUpRight size={14} />}>
          <Link href={primaryHref}>
            {project ? "Open proof" : "Drop receipt"}
          </Link>
        </Button>
      </div>

      <Surface variant="accent" radius="md" padding="md" className="mt-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <CardMeta>Next proof move</CardMeta>
            <p className="mt-1 text-sm leading-6 text-foreground">
              {nextAction}
            </p>
          </div>
          <Badge variant="secondary" appearance="light" size="lg">
            <Send size={12} strokeWidth={1.8} />
            Build loop
          </Badge>
        </div>
      </Surface>

      <div className="mt-4 grid gap-3 md:grid-cols-4">
        {steps.map((step) => {
          const isReady = step.state === "ready";
          const Icon = isReady ? CheckCircle2 : CircleDot;
          return (
            <Link key={step.id} href={step.href} className="block">
              <Card
                variant="interactive"
                padding="sm"
                radius="md"
                className="min-h-[132px]"
              >
                <CardHeader className="mb-0 gap-4">
                  <Badge
                    variant={packetPathStateVariant(step.state)}
                    appearance="light"
                    size="sm"
                    className="w-fit"
                  >
                    <Icon size={12} strokeWidth={1.8} />
                    {packetPathStateLabel(step.state)}
                  </Badge>
                  <CardTitle as="h3" className="text-sm">
                    {step.label}
                  </CardTitle>
                  <CardDescription className="text-xs leading-5">
                    {step.detail}
                  </CardDescription>
                </CardHeader>
              </Card>
            </Link>
          );
        })}
      </div>
    </Surface>
  );
}
