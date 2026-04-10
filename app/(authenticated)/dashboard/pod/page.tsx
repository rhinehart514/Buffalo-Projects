"use client";

import { IconUsers } from "@tabler/icons-react";
import { m } from "framer-motion";
import Link from "next/link";

import { PodDashboard } from "./PodDashboard";
import { usePodData } from "./usePodData";

import { butterTransition } from "@/lib/animations";
import { useAuthStore } from "@/stores/authStore";

export default function PodPage() {
  const { user } = useAuthStore();
  const { pod, members, milestones, session, loading, error } = usePodData();

  // Loading state
  if (loading) {
    return (
      <div className="flex flex-col text-foreground">
        <div className="mx-auto max-w-4xl w-full px-6 py-10 md:px-8 md:py-14">
          <div className="mb-8 space-y-2">
            <div className="h-7 w-48 animate-pulse rounded bg-secondary" />
            <div className="h-4 w-32 animate-pulse rounded bg-secondary" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 mb-6">
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="h-36 animate-pulse rounded-xl bg-input"
              />
            ))}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="h-32 animate-pulse rounded-xl bg-input" />
            <div className="md:col-span-2 h-48 animate-pulse rounded-xl bg-input" />
          </div>
        </div>
      </div>
    );
  }

  // Not in a pod -- show a clear CTA
  if (error === "not-in-pod" || (!pod && !loading)) {
    return (
      <div className="flex items-center justify-center px-6 py-32">
        <m.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={butterTransition}
          className="max-w-md text-center"
        >
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-secondary">
            <IconUsers size={24} className="text-muted-foreground" />
          </div>
          <h1 className="text-2xl font-bold text-foreground">
            You&apos;re not in a pod yet
          </h1>
          <p className="mt-3 text-sm text-muted-foreground">
            Pods are small groups of builders in a cohort. Apply to join a
            cohort and you&apos;ll be placed in a pod.
          </p>
          <Link
            href="/apply"
            className="mt-6 inline-block rounded-full bg-primary px-6 py-3 text-sm font-medium text-foreground hover:brightness-110 transition-all no-underline"
          >
            Apply to a cohort
          </Link>
        </m.div>
      </div>
    );
  }

  // Generic error
  if (error) {
    return (
      <div className="flex items-center justify-center px-6 py-32">
        <div className="max-w-md text-center">
          <h1 className="text-2xl font-bold text-foreground">
            Something went wrong
          </h1>
          <p className="mt-3 text-sm text-muted-foreground">
            We couldn&apos;t load your pod. Please try again.
          </p>
          <button
            onClick={() => window.location.reload()}
            className="mt-6 inline-block rounded-full bg-primary px-6 py-3 text-sm font-medium text-foreground hover:brightness-110 transition-all"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  if (!pod) {return null;}

  return (
    <PodDashboard
      pod={pod}
      members={members}
      milestones={milestones}
      session={session}
      currentUid={user?.uid ?? ""}
    />
  );
}
