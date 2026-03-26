"use client";

import { m } from "framer-motion";
import Link from "next/link";

import { staggerContainer, staggerItem } from "@/lib/animations";
import type { PageStrengthResult } from "@/utils/pageStrength";

interface PageStrengthBreakdownProps {
  result: PageStrengthResult;
}

const STRENGTH_ITEMS: Array<{
  key: keyof PageStrengthResult["breakdown"];
  label: string;
  weight: number;
  href: string;
}> = [
  {
    key: "hasProject",
    label: "Has a project",
    weight: 20,
    href: "/dashboard/projects",
  },
  {
    key: "hasWorkEntries",
    label: "Has work entries",
    weight: 15,
    href: "/dashboard/log",
  },
  {
    key: "hasVouch",
    label: "Has a vouch",
    weight: 15,
    href: "/dashboard/settings",
  },
  {
    key: "hasBio",
    label: "Has bio or one-liner",
    weight: 10,
    href: "/dashboard/settings",
  },
  {
    key: "hasPhoto",
    label: "Has photo evidence",
    weight: 10,
    href: "/dashboard/settings",
  },
  {
    key: "hasMetric",
    label: "Has impact metric",
    weight: 10,
    href: "/dashboard/projects",
  },
  {
    key: "isPublic",
    label: "Page is public",
    weight: 10,
    href: "/dashboard/settings",
  },
  {
    key: "hasGithub",
    label: "GitHub connected",
    weight: 10,
    href: "/dashboard/integrations",
  },
];

export function PageStrengthBreakdown({ result }: PageStrengthBreakdownProps) {
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <p className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground mb-3">
        Page strength breakdown
      </p>
      <m.div
        variants={staggerContainer}
        initial="initial"
        animate="animate"
        className="space-y-2"
      >
        {STRENGTH_ITEMS.map((item) => {
          const done = result.breakdown[item.key];
          return (
            <m.div key={item.key} variants={staggerItem}>
              <Link
                href={item.href}
                className={`flex items-center gap-2.5 py-1 no-underline group rounded-md -mx-1 px-1 transition-colors ${
                  !done ? "hover:bg-primary/[0.04]" : ""
                }`}
              >
                <span
                  className={`flex h-4 w-4 items-center justify-center rounded border text-[9px] font-bold shrink-0 ${
                    done
                      ? "border-emerald-500 bg-emerald-500/10 text-emerald-500"
                      : "border-border text-transparent"
                  }`}
                  aria-label={done ? "Complete" : "Incomplete"}
                >
                  <span aria-hidden="true">&#10003;</span>
                </span>
                <span
                  className={`text-xs flex-1 ${
                    done
                      ? "text-muted-foreground"
                      : "text-foreground group-hover:text-primary"
                  } transition-colors`}
                >
                  {item.label}
                </span>
                <span className="text-[10px] text-muted-foreground/40 tabular-nums">
                  +{item.weight}
                </span>
                {!done && (
                  <span className="text-primary text-[10px] opacity-0 group-hover:opacity-100 transition-opacity">
                    &rarr;
                  </span>
                )}
              </Link>
            </m.div>
          );
        })}
      </m.div>
    </div>
  );
}
