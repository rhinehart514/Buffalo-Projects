"use client";

import { m } from "framer-motion";
import { ArrowRight, Bell } from "lucide-react";
import type { CSSProperties } from "react";

import { ANIMATIONS } from "@/lib/animations";
import { cn } from "@/lib/utils";

interface DiscoverCardProps {
  title: string;
  subtitle: string;
  imageUrl: string;
  themeColor: string; // HSL values e.g. "250 50% 30%"
  href?: string;
  comingSoon?: boolean;
  notifyEnabled?: boolean;
  onNotifyToggle?: () => void;
  count?: number;
  className?: string;
}

export function DiscoverCard({
  title,
  subtitle,
  imageUrl,
  themeColor,
  href,
  comingSoon = false,
  notifyEnabled = false,
  onNotifyToggle,
  count,
  className,
}: DiscoverCardProps) {
  const content = (
    <m.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={ANIMATIONS.transition.butter}
      whileHover={comingSoon ? undefined : { scale: 1.02, y: -4 }}
      whileTap={comingSoon ? undefined : { scale: 0.98 }}
      style={
        {
          "--theme-color": themeColor,
        } as CSSProperties
      }
      className={cn(
        "group relative h-full w-full overflow-hidden rounded-2xl",
        "transition-shadow duration-500",
        comingSoon
          ? "cursor-default"
          : "cursor-pointer hover:shadow-[0_0_60px_-15px_hsl(var(--theme-color)/0.6)]",
        className,
      )}
    >
      {/* Background image */}
      <div
        className={cn(
          "absolute inset-0 bg-cover bg-center transition-transform duration-500",
          !comingSoon && "group-hover:scale-110",
        )}
        style={{ backgroundImage: `url(${imageUrl})` }}
      />

      {/* Gradient overlay */}
      <div
        className="absolute inset-0"
        style={{
          background: comingSoon
            ? `linear-gradient(to top, hsl(var(--theme-color) / 0.95), hsl(var(--theme-color) / 0.8) 40%, hsl(var(--theme-color) / 0.6) 100%)`
            : `linear-gradient(to top, hsl(var(--theme-color) / 0.9), hsl(var(--theme-color) / 0.6) 30%, transparent 60%)`,
        }}
      />

      {/* Coming soon overlay */}
      {comingSoon && (
        <div className="absolute inset-0 bg-background/30 backdrop-blur-[2px]" />
      )}

      {/* Content */}
      <div className="relative flex h-full flex-col justify-end p-5">
        {comingSoon && (
          <span className="mb-3 inline-flex w-fit items-center rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-white/80 backdrop-blur-sm">
            Coming Soon
          </span>
        )}

        <h3 className="text-xl font-bold tracking-tight text-white">{title}</h3>
        <p className="mt-1 text-[13px] font-medium text-white/75">{subtitle}</p>

        {/* Action area */}
        {comingSoon ? (
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onNotifyToggle?.();
            }}
            className={cn(
              "mt-5 flex items-center justify-between rounded-xl px-4 py-3 backdrop-blur-md transition-all duration-300",
              notifyEnabled
                ? "bg-white/20 text-white"
                : "bg-[hsl(var(--theme-color)/0.3)] text-white/80 hover:bg-[hsl(var(--theme-color)/0.4)]",
            )}
          >
            <span className="text-[13px] font-semibold">
              {notifyEnabled ? "Notifications On" : "Notify Me"}
            </span>
            <Bell
              className={cn(
                "h-4 w-4 transition-transform",
                notifyEnabled && "fill-current",
              )}
            />
          </button>
        ) : (
          <div
            className={cn(
              "mt-5 flex items-center justify-between rounded-xl px-4 py-3 backdrop-blur-md transition-all duration-300",
              "bg-[hsl(var(--theme-color)/0.2)] border border-[hsl(var(--theme-color)/0.3)]",
              "group-hover:bg-[hsl(var(--theme-color)/0.4)] group-hover:border-[hsl(var(--theme-color)/0.5)]",
            )}
          >
            <span className="text-[13px] font-semibold text-white">
              {count !== undefined ? `${count} available` : "Explore"}
            </span>
            <ArrowRight className="h-4 w-4 text-white transition-transform duration-300 group-hover:translate-x-1" />
          </div>
        )}
      </div>
    </m.div>
  );

  if (href && !comingSoon) {
    return (
      <a href={href} className="block h-full">
        {content}
      </a>
    );
  }

  return content;
}
