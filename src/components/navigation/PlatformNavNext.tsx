"use client";

import { m, useReducedMotion } from "framer-motion";
import type { Route } from "next";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useMemo } from "react";
import type React from "react";

import { NavBrand } from "./NavBrand";
import { NavMobileMenu } from "./NavMobileMenu";
import { NavUserSection } from "./NavUserSection";

import { TwentySixLockBadge } from "@/components/common/TwentySixLockBadge";
import { TWENTY_SIX_UNLOCKED } from "@/config/featureFlags";
import { easings } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/authStore";


interface NavItem {
  label: string;
  href: string;
  requiresAuth?: boolean;
  locked?: boolean;
  badge?: React.ReactNode;
}

const listVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.08,
      delayChildren: 0.1,
    },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: -6 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.28,
      ease: easings.easeOut,
    },
  },
};

/**
 * Desktop navigation items list
 */
function NavItems({
  items,
  shouldReduceMotion,
  pathname,
}: {
  items: NavItem[];
  shouldReduceMotion: boolean;
  pathname: string;
}) {
  return (
    <m.ul
      className="flex flex-row items-center gap-8"
      initial={shouldReduceMotion ? false : "hidden"}
      {...(!shouldReduceMotion ? { animate: "visible" as const } : {})}
      variants={listVariants}
    >
      {items.map((item) => {
        const isDashboard = item.href === "/dashboard";
        const isEditRoute = pathname.startsWith("/edit/");
        const isActive =
          pathname === item.href ||
          (item.href !== "/" && pathname.startsWith(`${item.href}/`)) ||
          (isDashboard && isEditRoute);
        const isTwentySix = item.label === "'26";

        if (isTwentySix) {
          return (
            <m.li
              key={item.label}
              variants={itemVariants}
              className="ml-4 lg:ml-6"
            >
              <TwentySixLockBadge />
            </m.li>
          );
        }

        return (
          <m.li key={item.label} variants={itemVariants}>
            <Link
              href={item.href as Route}
              className={cn(
                "relative flex items-center gap-2 text-sm font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-md px-3 py-1.5",
                isActive
                  ? "text-foreground"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted",
              )}
            >
              <span>{item.label}</span>
              {item.badge}
            </Link>
          </m.li>
        );
      })}
    </m.ul>
  );
}

export function PlatformNavNext() {
  const { user } = useAuthStore();
  const pathname = usePathname();
  const shouldReduceMotion = useReducedMotion();

  const navItems = useMemo<NavItem[]>(() => {
    if (!user) {
      return [
        { label: "Home", href: "/" },
        { label: "About", href: "/about" },
        { label: "Resources", href: "/resources" },
      ];
    }

    return [
      { label: "Dashboard", href: "/dashboard", requiresAuth: true },
      { label: "Discover", href: "/dashboard/discover", requiresAuth: true },
      TWENTY_SIX_UNLOCKED
        ? { label: "Programs", href: "/programs" }
        : { label: "'26", href: "/26" },
    ];
  }, [user]);

  return (
    <m.header
      className="sticky top-0 z-50 border-b border-border bg-background/95 backdrop-blur-md"
      initial={shouldReduceMotion ? false : { opacity: 0, y: -8 }}
      {...(!shouldReduceMotion
        ? {
            animate: {
              opacity: 1,
              y: 0,
              transition: { duration: 0.2, ease: "easeOut" },
            },
          }
        : {})}
      layout
    >
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[100] focus:rounded focus:bg-background focus:px-4 focus:py-2 focus:text-sm focus:text-foreground focus:shadow-lg"
      >
        Skip to main content
      </a>
      <div className="mx-auto grid h-16 max-w-6xl grid-cols-[auto_1fr_auto] items-center gap-4 px-4 sm:px-6 lg:px-8">
        {/* Logo/Brand */}
        <NavBrand />

        {/* Desktop Navigation */}
        <nav className="hidden items-center justify-center gap-8 md:flex">
          <NavItems
            items={navItems}
            shouldReduceMotion={Boolean(shouldReduceMotion)}
            pathname={pathname}
          />
        </nav>

        {/* User Section + Mobile Menu */}
        <div className="flex items-center justify-end gap-2">
          <NavUserSection user={user} />
          <NavMobileMenu
            navItems={navItems}
            pathname={pathname}
            shouldReduceMotion={Boolean(shouldReduceMotion)}
            user={user}
          />
        </div>
      </div>
    </m.header>
  );
}
