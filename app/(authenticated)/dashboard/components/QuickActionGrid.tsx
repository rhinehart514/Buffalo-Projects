"use client";

import {
  IconActivity,
  IconUser,
  IconFolders,
  IconPlug,
} from "@tabler/icons-react";
import { m } from "framer-motion";
import Link from "next/link";

import { staggerItem, liftHover, glowHover } from "@/lib/animations";

interface QuickActionGridProps {
  workEntryCount: number;
  projectCount: number;
  handle?: string;
  githubConnected: boolean;
}

const actions = [
  {
    href: "/dashboard/log",
    icon: IconActivity,
    title: "Log Work",
    primary: true,
  },
  {
    href: "/dashboard/profile",
    icon: IconUser,
    title: "Profile",
    primary: false,
  },
  {
    href: "/dashboard/projects",
    icon: IconFolders,
    title: "Projects",
    primary: false,
  },
  {
    href: "/dashboard/integrations",
    icon: IconPlug,
    title: "Integrations",
    primary: false,
  },
] as const;

export function QuickActionGrid({
  workEntryCount,
  projectCount,
  handle,
  githubConnected,
}: QuickActionGridProps) {
  const details: Record<string, string> = {
    "Log Work":
      workEntryCount === 0
        ? "Start logging what you build"
        : `${workEntryCount} entr${workEntryCount !== 1 ? "ies" : "y"} logged`,
    Profile: handle
      ? `buffaloprojects.com/b/${handle}`
      : "Set up your project page",
    Projects:
      projectCount === 0
        ? "Add your first project"
        : `${projectCount} project${projectCount !== 1 ? "s" : ""}`,
    Integrations: githubConnected
      ? "GitHub connected"
      : "Connect GitHub to auto-log",
  };

  return (
    <div className="grid grid-cols-2 gap-3">
      {actions.map((action) => {
        const Icon = action.icon;
        const hover = action.primary
          ? { ...liftHover, ...glowHover }
          : liftHover;
        return (
          <m.div key={action.title} variants={staggerItem}>
            <Link
              href={action.href}
              className={`block rounded-xl border p-4 transition-all no-underline group ${
                action.primary
                  ? "border-primary/20 bg-primary/[0.04] hover:bg-primary/[0.08]"
                  : "border-border bg-card hover:border-foreground/10"
              }`}
            >
              <m.div {...hover}>
                <div className="flex items-center justify-between mb-2">
                  <Icon
                    size={18}
                    stroke={1.5}
                    className={
                      action.primary ? "text-primary" : "text-muted-foreground"
                    }
                  />
                  <span className="text-muted-foreground group-hover:text-foreground group-hover:translate-x-0.5 transition-all text-sm">
                    &rarr;
                  </span>
                </div>
                <p className="text-sm font-semibold text-foreground">
                  {action.title}
                </p>
                <p className="text-[11px] text-muted-foreground mt-0.5 truncate">
                  {details[action.title]}
                </p>
              </m.div>
            </Link>
          </m.div>
        );
      })}
    </div>
  );
}
