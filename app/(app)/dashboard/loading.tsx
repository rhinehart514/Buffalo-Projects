import {
  DashboardLayout,
  ContentGrid,
  DashboardSkeleton,
} from "@/components/unified";

/**
 * Dashboard Loading State
 * Design System v2 - "Effortless Premium" loading experience
 *
 * Uses the new animated skeleton components for a polished loading state.
 */
export default function DashboardLoading() {
  return (
    <DashboardLayout maxWidth="default">
      <ContentGrid
        sidebar={
          <div className="space-y-4">
            {/* Stats Sidebar Skeleton */}
            <div className="rounded-xl border border-[rgba(255,255,255,0.06)] bg-[#0A0A0A] p-4">
              <div className="h-5 w-20 rounded bg-[#1A1A1A] animate-pulse mb-4" />
              <div className="space-y-3">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="flex items-center justify-between">
                    <div className="h-4 w-24 rounded bg-[#1A1A1A] animate-pulse" />
                    <div className="h-6 w-12 rounded bg-[#1A1A1A] animate-pulse" />
                  </div>
                ))}
              </div>
            </div>
            {/* Skills Skeleton */}
            <div className="rounded-xl border border-[rgba(255,255,255,0.06)] bg-[#0A0A0A] p-4">
              <div className="h-5 w-16 rounded bg-[#1A1A1A] animate-pulse mb-3" />
              <div className="flex flex-wrap gap-2">
                {Array.from({ length: 5 }).map((_, i) => (
                  <div
                    key={i}
                    className="h-6 rounded-full bg-[#1A1A1A] animate-pulse"
                    style={{ width: `${60 + i * 10}px` }}
                  />
                ))}
              </div>
            </div>
          </div>
        }
        sidebarWidth="default"
      >
        {/* Main Content */}
        <div className="space-y-6">
          {/* Header with Avatar */}
          <div className="flex items-start gap-4 mb-6">
            <div className="h-20 w-20 rounded-xl bg-[#1A1A1A] animate-pulse" />
            <div className="flex-1 space-y-2">
              <div className="h-8 w-48 rounded bg-[#1A1A1A] animate-pulse" />
              <div className="h-4 w-32 rounded bg-[#1A1A1A] animate-pulse" />
              <div className="flex gap-2">
                <div className="h-6 w-24 rounded-full bg-[#1A1A1A] animate-pulse" />
                <div className="h-6 w-20 rounded-full bg-[#1A1A1A] animate-pulse" />
              </div>
            </div>
          </div>

          {/* Welcome Card Skeleton */}
          <div className="rounded-xl border border-[rgba(255,255,255,0.06)] bg-[#0A0A0A] p-4">
            <div className="h-6 w-64 rounded bg-[#1A1A1A] animate-pulse mb-2" />
            <div className="h-4 w-96 max-w-full rounded bg-[#1A1A1A] animate-pulse" />
          </div>

          {/* Action Buttons Skeleton */}
          <div className="flex gap-2">
            <div className="h-9 w-32 rounded-md bg-[#0070F3]/20 animate-pulse" />
            <div className="h-9 w-24 rounded-md bg-[#1A1A1A] animate-pulse" />
            <div className="h-9 w-20 rounded-md bg-[#1A1A1A] animate-pulse" />
          </div>

          {/* Projects Section Header */}
          <div className="space-y-1">
            <div className="h-6 w-32 rounded bg-[#1A1A1A] animate-pulse" />
            <div className="h-4 w-48 rounded bg-[#1A1A1A] animate-pulse" />
          </div>

          {/* Filter Bar Skeleton */}
          <div className="h-12 rounded-lg border border-[rgba(255,255,255,0.06)] bg-[#0A0A0A] animate-pulse" />

          {/* Projects Grid Skeleton */}
          <DashboardSkeleton />
        </div>
      </ContentGrid>
    </DashboardLayout>
  );
}
