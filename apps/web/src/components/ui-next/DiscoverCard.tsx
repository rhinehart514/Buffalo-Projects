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
        "group relative h-full w-full overflow-hidden rounded-card",
        "transition-shadow duration-500",
        comingSoon
          ? "cursor-default"
          : "cursor-pointer hover:shadow-sm hover:shadow-black/10 dark:hover:shadow-black/30",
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

      {/* Neutral image overlay */}
      <div
        className="absolute inset-0"
        style={{
          background: comingSoon
            ? "linear-gradient(to top, hsl(var(--foreground) / 0.86), hsl(var(--foreground) / 0.62) 45%, hsl(var(--foreground) / 0.38) 100%)"
            : "linear-gradient(to top, hsl(var(--foreground) / 0.82), hsl(var(--foreground) / 0.48) 34%, transparent 66%)",
        }}
      />

      {/* Coming soon overlay */}
      {comingSoon && <div className="absolute inset-0 bg-background/30" />}

      {/* Content */}
      <div className="relative flex h-full flex-col justify-end p-5">
        {comingSoon && (
          <span className="mb-3 inline-flex w-fit items-center rounded-badge bg-background/80 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-foreground shadow-sm">
            Coming Soon
          </span>
        )}

        <h3 className="text-xl font-bold tracking-tight text-background">
          {title}
        </h3>
        <p className="mt-1 text-[13px] font-medium text-background/75">
          {subtitle}
        </p>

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
              "mt-5 flex items-center justify-between rounded-control px-4 py-3 transition-all duration-300",
              notifyEnabled
                ? "bg-background text-foreground"
                : "border border-border bg-background/80 text-foreground hover:bg-background",
            )}
          >
            <span className="text-[13px] font-semibold">
              {notifyEnabled ? "Notifications On" : "Notify Me"}
            </span>
            <Bell
              className={cn(
                "size-4 transition-transform",
                notifyEnabled && "fill-current",
              )}
            />
          </button>
        ) : (
          <div
            className={cn(
              "mt-5 flex items-center justify-between rounded-control px-4 py-3 transition-all duration-300",
              "border border-border bg-background/80",
              "group-hover:bg-background group-hover:border-border-hover",
            )}
          >
            <span className="text-[13px] font-semibold text-foreground">
              {count !== undefined ? `${count} available` : "Explore"}
            </span>
            <ArrowRight className="size-4 text-foreground transition-transform duration-300 group-hover:translate-x-1" />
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
