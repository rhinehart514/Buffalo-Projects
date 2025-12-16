import {
  DashboardLayout,
  PageHeader,
  ProjectGrid,
  CardSkeleton,
} from "@/components/unified";

/**
 * Discover Loading State
 * Design System v2 - "Effortless Premium" gallery loading experience
 */
export default function DiscoverLoading() {
  return (
    <DashboardLayout maxWidth="wide">
      {/* Page Header Skeleton */}
      <PageHeader
        title=""
        animate={false}
        className="mb-6"
      />
      <div className="mb-8 space-y-2">
        <div className="h-8 w-56 rounded bg-[#1A1A1A] animate-pulse" />
        <div className="h-5 w-80 rounded bg-[#1A1A1A] animate-pulse" />
      </div>

      {/* Filters skeleton */}
      <div className="mb-6 flex flex-wrap gap-3">
        {Array.from({ length: 5 }).map((_, i) => (
          <div
            key={i}
            className="h-10 rounded-lg bg-[#0A0A0A] border border-[rgba(255,255,255,0.06)] animate-pulse"
            style={{ width: `${80 + i * 20}px` }}
          />
        ))}
      </div>

      {/* Matches Section Skeleton (if user has asks) */}
      <div className="mb-8 p-4 rounded-xl border border-[rgba(255,255,255,0.06)] bg-[#0A0A0A]">
        <div className="flex items-center justify-between mb-4">
          <div className="h-6 w-40 rounded bg-[#1A1A1A] animate-pulse" />
          <div className="h-8 w-20 rounded bg-[#1A1A1A] animate-pulse" />
        </div>
        <div className="flex gap-4 overflow-hidden">
          {Array.from({ length: 3 }).map((_, i) => (
            <div
              key={i}
              className="flex-shrink-0 w-72 h-48 rounded-lg bg-[#1A1A1A] animate-pulse"
            />
          ))}
        </div>
      </div>

      {/* Gallery grid skeleton */}
      <ProjectGrid columns={3}>
        {Array.from({ length: 9 }).map((_, i) => (
          <CardSkeleton key={i} />
        ))}
      </ProjectGrid>
    </DashboardLayout>
  );
}
