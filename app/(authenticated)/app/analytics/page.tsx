"use client";

import Link from "next/link";

import { useDashboardData } from "../../dashboard/hooks/useDashboardData";

import { Button, GlassCard, Skeleton } from "@/components/ui-next";

export default function AppAnalyticsPage() {
  const { viewState, builder, projects, workEntries, vouches } =
    useDashboardData();

  if (viewState === "loading") {
    return (
      <div className="px-4 py-8 sm:px-8 md:pl-24">
        <Skeleton variant="card" className="h-[360px] max-w-[1100px]" />
      </div>
    );
  }

  const publicProjects = projects.filter(
    (project) => project.privacy === "public" || project.privacy === "link",
  );
  const demoClicks = 0;
  const githubClicks = 0;

  return (
    <div className="min-h-screen px-4 py-8 sm:px-8 md:pl-24">
      <div className="mx-auto max-w-[1100px]">
        <h1 className="text-[28px] font-bold text-[#EAEDF3]">Analytics</h1>
        <p className="mt-1 text-sm text-[#8B8FA5]">
          Signals that show whether your proof is working.
        </p>
        <div className="mt-6 grid gap-4 md:grid-cols-4">
          {[
            ["Projects shareable", publicProjects.length],
            ["Evidence entries", workEntries.length],
            ["Vouches", vouches.length],
            ["Demo clicks", demoClicks],
            ["GitHub clicks", githubClicks],
          ].map(([label, value]) => (
            <GlassCard key={label} animated={false}>
              <p className="text-3xl font-bold text-[#EAEDF3]">{value}</p>
              <p className="mt-1 text-sm text-[#8B8FA5]">{label}</p>
            </GlassCard>
          ))}
        </div>
        <GlassCard animated={false} className="mt-6">
          <h2 className="text-lg font-semibold text-[#EAEDF3]">Suggestion</h2>
          <p className="mt-2 text-sm text-[#8B8FA5]">
            {publicProjects.length === 0
              ? "Publish or link-share one project before sending applications."
              : "Share your strongest project page and watch which evidence links get attention."}
          </p>
          {builder?.handle && (
            <Button asChild variant="secondary" className="mt-4">
              <Link href={`/b/${builder.handle}`}>Open public page</Link>
            </Button>
          )}
        </GlassCard>
      </div>
    </div>
  );
}
