"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { IconUsers } from "@tabler/icons-react";

import { useAuthStore } from "@/stores/authStore";

interface CohortGateProps {
  children: ReactNode;
}

export function CohortGate({ children }: CohortGateProps) {
  const { builderMode } = useAuthStore();

  // Still loading mode from API — show skeleton
  if (builderMode === null) {
    return (
      <div className="flex items-center justify-center px-6 py-32">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  if (builderMode !== "cohort") {
    return (
      <div className="flex items-center justify-center px-6 py-32">
        <div className="max-w-md text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
            <IconUsers size={24} stroke={1.5} className="text-primary" />
          </div>
          <h2 className="text-xl font-bold text-foreground">
            Cohort members only
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            This feature is available to cohort members. Join the next cohort to
            get access to tools, pods, resources, and more.
          </p>
          <Link
            href="/program"
            className="mt-6 inline-block rounded-full bg-primary px-6 py-3 text-sm font-medium text-primary-foreground hover:brightness-110 transition-all"
          >
            Join the next cohort &rarr;
          </Link>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
