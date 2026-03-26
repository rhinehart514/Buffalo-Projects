"use client";

import type { GBPStats } from "@/types/accelerator";

function relativeTime(dateStr: string): string {
  const now = Date.now();
  const then = new Date(dateStr).getTime();
  const diffMs = now - then;
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) {
    return "just now";
  }
  if (diffMins < 60) {
    return `${diffMins}m ago`;
  }
  if (diffHours < 24) {
    return `${diffHours}h ago`;
  }
  if (diffDays === 1) {
    return "yesterday";
  }
  if (diffDays < 30) {
    return `${diffDays}d ago`;
  }
  return `${Math.floor(diffDays / 30)}mo ago`;
}

function StarDots({ rating }: { rating: number }) {
  return (
    <span className="inline-flex items-center gap-0.5">
      {Array.from({ length: 5 }, (_, i) => (
        <span
          key={i}
          className={`inline-block h-2 w-2 rounded-full ${
            i < Math.round(rating) ? "bg-amber-400" : "bg-border"
          }`}
        />
      ))}
    </span>
  );
}

interface GBPOverviewProps {
  stats: GBPStats;
  businessName: string;
}

export function GBPOverview({ stats, businessName }: GBPOverviewProps) {
  const maxEngagement = Math.max(...stats.weeklyEngagement, 1);
  const mapsSearchUrl = `https://www.google.com/maps/search/${encodeURIComponent(businessName)}`;

  return (
    <div className="rounded-xl border border-border bg-card p-5 space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-foreground">
          Google Business Profile
        </h3>
        <a
          href={mapsSearchUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[10px] text-primary hover:text-primary/80 transition-colors no-underline"
        >
          {businessName} &rarr;
        </a>
      </div>

      {/* Rating hero */}
      <div className="flex items-baseline gap-3">
        <span className="text-2xl font-bold text-foreground">
          {stats.averageRating.toFixed(1)}
        </span>
        <div className="flex flex-col gap-0.5">
          <StarDots rating={stats.averageRating} />
          <span className="text-[10px] text-muted-foreground">
            {stats.totalReviews.toLocaleString()} reviews
          </span>
        </div>
      </div>

      {/* Performance metrics row */}
      <div>
        <p className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground mb-2">
          Performance · Last 30 days
        </p>
        <div className="grid grid-cols-3 gap-3">
          <div>
            <p className="text-lg font-semibold text-foreground">
              {stats.performance.websiteClicks.toLocaleString()}
            </p>
            <p className="text-[10px] text-muted-foreground">Website clicks</p>
          </div>
          <div>
            <p className="text-lg font-semibold text-foreground">
              {stats.performance.directionRequests.toLocaleString()}
            </p>
            <p className="text-[10px] text-muted-foreground">Directions</p>
          </div>
          <div>
            <p className="text-lg font-semibold text-foreground">
              {stats.performance.callClicks.toLocaleString()}
            </p>
            <p className="text-[10px] text-muted-foreground">Phone calls</p>
          </div>
        </div>
      </div>

      {/* Weekly engagement chart */}
      {stats.weeklyEngagement.some((v) => v > 0) && (
        <div>
          <p className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground mb-2">
            Engagement · 12 weeks
          </p>
          <div className="flex items-end gap-1 h-16">
            {stats.weeklyEngagement.map((value, i) => (
              <div
                key={i}
                className="flex-1 rounded-sm bg-primary transition-all"
                style={{
                  height: `${Math.max((value / maxEngagement) * 100, 2)}%`,
                  opacity: value === 0 ? 0.15 : 1,
                }}
                title={`Week ${i + 1}: ${value} interactions`}
              />
            ))}
          </div>
        </div>
      )}

      {/* Recent reviews */}
      {stats.recentReviews.length > 0 && (
        <div>
          <p className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground mb-2">
            Recent reviews
          </p>
          <div className="space-y-2">
            {stats.recentReviews.slice(0, 5).map((review) => (
              <div key={review.reviewId} className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <StarDots rating={review.starRating} />
                  <span className="text-xs text-foreground font-medium truncate">
                    {review.reviewerName}
                  </span>
                  <span className="text-[10px] text-muted-foreground/40 shrink-0 ml-auto">
                    {relativeTime(review.createTime)}
                  </span>
                </div>
                {review.comment && (
                  <p className="text-[10px] text-muted-foreground leading-relaxed">
                    {review.comment.length > 100
                      ? `${review.comment.slice(0, 100)}...`
                      : review.comment}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Summary row */}
      <div className="flex items-center gap-4 pt-2 border-t border-border/50">
        <span className="text-[10px] text-muted-foreground">
          {stats.totalReviews} reviews
        </span>
        <span className="text-[10px] text-muted-foreground">
          {stats.averageRating.toFixed(1)} avg
        </span>
        <span className="text-[10px] text-muted-foreground">
          {stats.performance.searchImpressions.toLocaleString()} impressions
        </span>
      </div>
    </div>
  );
}
