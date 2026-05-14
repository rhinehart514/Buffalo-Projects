"use client";

import { Eye, TrendingDown, TrendingUp } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { useAuthStore } from "@/stores/authStore";

interface ProfileViewsData {
  thisWeek: number;
  lastWeek: number;
  trendPercent: number;
  trendDirection: "up" | "down" | "flat";
}

interface ProfileViewsWidgetProps {
  handle: string;
}

export function ProfileViewsWidget({ handle }: ProfileViewsWidgetProps) {
  const [data, setData] = useState<ProfileViewsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const { getIdToken } = useAuthStore();

  useEffect(() => {
    async function fetchViews() {
      try {
        const token = await getIdToken();
        if (!token) {
          setError(true);
          setLoading(false);
          return;
        }

        const res = await fetch("/api/me/profile-views", {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (!res.ok) {
          setError(true);
          setLoading(false);
          return;
        }

        const json = await res.json();
        setData(json);
      } catch {
        setError(true);
      } finally {
        setLoading(false);
      }
    }

    fetchViews();
  }, [getIdToken]);

  // Loading skeleton
  if (loading) {
    return (
      <div className="rounded-[14px] border border-[#FFFFFF0A] bg-[#FFFFFF05] px-4 py-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-4 w-4 rounded bg-[#FFFFFF0A] animate-pulse" />
            <div className="h-4 w-20 rounded bg-[#FFFFFF0A] animate-pulse" />
          </div>
          <div className="h-4 w-16 rounded bg-[#FFFFFF0A] animate-pulse" />
        </div>
      </div>
    );
  }

  // Error state - fail silently, just don't show the widget
  if (error) {
    return null;
  }

  const hasViews = data && data.thisWeek > 0;
  const showTrend = data && data.lastWeek > 0;

  return (
    <Link
      href={`/b/${handle}`}
      className="flex items-center justify-between rounded-[14px] border border-[#FFFFFF0A] bg-[#FFFFFF05] px-4 py-3 transition-colors hover:border-[#FFFFFF18] hover:bg-[#FFFFFF0A]"
    >
      <div className="flex items-center gap-3">
        <Eye size={16} strokeWidth={1.5} className="text-[#5C6078]" />
        <span className="text-[13px] font-medium text-[#EAEDF3]">
          Profile views
        </span>
      </div>

      <div className="flex items-center gap-2">
        {hasViews ? (
          <>
            <span className="text-[12px] text-[#8B8FA5]">
              {data.thisWeek} this week
            </span>
            {showTrend && data.trendPercent !== 0 && (
              <span
                className={`flex items-center gap-0.5 text-[11px] ${
                  data.trendDirection === "up"
                    ? "text-[#3B82F6]"
                    : "text-[#5C6078]"
                }`}
              >
                {data.trendDirection === "up" ? (
                  <TrendingUp size={12} strokeWidth={1.5} />
                ) : (
                  <TrendingDown size={12} strokeWidth={1.5} />
                )}
                {Math.abs(data.trendPercent)}%
              </span>
            )}
          </>
        ) : (
          <span className="text-[12px] text-[#5C6078]">No views yet</span>
        )}
      </div>
    </Link>
  );
}
