"use client";

/**
 * Navigation - Unified navigation component
 *
 * Replaces both LandingNav and PlatformNavNext with a single
 * dark-theme navigation that adapts based on variant and auth state.
 *
 * Features:
 * - Auth-aware navigation items
 * - TwentySix badge
 * - Mobile hamburger menu
 * - Sticky + backdrop blur
 * - Skip-to-content link for accessibility
 * - Active route highlighting
 * - Dark theme styling (works with PageLayout)
 *
 * Variants:
 * - default: Full navigation with all items
 * - minimal: Logo + auth only (for auth pages, editor)
 */

import { m, useReducedMotion } from "framer-motion";
import type { Route } from "next";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import { AnimatedLogo } from "@/components/common/AnimatedLogo";
import { TwentySixLockBadge } from "@/components/common/TwentySixLockBadge";
import { UserMenu } from "@/components/common/UserMenu";
import { NotificationDropdown } from "@/components/notifications/NotificationDropdown";
import {
  Button,
  Sheet,
  SheetContent,
  SheetTrigger,
  durationSeconds,
  easing,
} from "@/components/unified";
import { TWENTY_SIX_UNLOCKED } from "@/config/featureFlags";
import { Menu, X } from "@/icons";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/authStore";

interface NavItem {
  label: string;
  href: string;
  requiresAuth?: boolean;
}

export type NavigationVariant = "default" | "minimal";

interface NavigationProps {
  /** Navigation variant */
  variant?: NavigationVariant;
  /** Additional classes */
  className?: string;
}

// Animation variants for staggered list - using DS v2 tokens
const listVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: durationSeconds.fast * 0.4, // 0.08s
      delayChildren: durationSeconds.fast * 0.5, // 0.1s
    },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: -6 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: durationSeconds.smooth, // 0.25s
      ease: easing.default,
    },
  },
};

/**
 * Desktop navigation items list
 * DS v2 aligned: Uses semantic color tokens and smooth transitions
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
      className="flex flex-row items-center gap-6 lg:gap-8"
      initial={shouldReduceMotion ? false : "hidden"}
      {...(!shouldReduceMotion ? { animate: "visible" as const } : {})}
      variants={listVariants}
    >
      {items.map((item) => {
        const isActive =
          pathname === item.href ||
          (item.href !== "/" && pathname.startsWith(`${item.href}/`));
        const isTwentySix = item.label === "'26";

        if (isTwentySix) {
          return (
            <m.li key={item.label} variants={itemVariants}>
              <TwentySixLockBadge />
            </m.li>
          );
        }

        return (
          <m.li key={item.label} variants={itemVariants}>
            <Link
              href={item.href as Route}
              className={cn(
                // Base - DS v2 typography
                "relative flex items-center gap-2 text-sm font-medium",
                "rounded-md px-3 py-1.5",
                // Transitions - DS v2 motion
                "transition-all duration-200 ease-out",
                // Focus - DS v2 accessible focus ring
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0070F3]/50",
                // States - DS v2 color tokens
                isActive
                  ? [
                      // Active: primary text + subtle accent indicator
                      "text-[#FFFFFF]",
                      "after:absolute after:bottom-0 after:left-3 after:right-3",
                      "after:h-0.5 after:rounded-full after:bg-[#0070F3]",
                    ]
                  : [
                      // Inactive: secondary text → primary on hover
                      "text-[#A3A3A3]",
                      "hover:text-[#FFFFFF]",
                      "hover:bg-[rgba(255,255,255,0.05)]",
                    ],
              )}
            >
              <span>{item.label}</span>
            </Link>
          </m.li>
        );
      })}
    </m.ul>
  );
}

/**
 * User section - notifications, new project, user menu
 * DS v2 aligned: Consistent ghost/glass button styling
 */
function UserSection({ userId }: { userId?: string }) {
  const router = useRouter();

  if (!userId) {
    return (
      <Button
        size="sm"
        variant="ghost"
        className={cn(
          // DS v2: secondary text → primary on hover
          "text-[#A3A3A3] hover:text-[#FFFFFF]",
          "hover:bg-[rgba(255,255,255,0.05)]",
          "transition-all duration-200 ease-out",
        )}
        onClick={() => router.push("/signin")}
      >
        Sign In
      </Button>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <Button
        size="sm"
        className={cn(
          // DS v2: Glass button style for primary action
          "hidden md:inline-flex",
          "bg-[rgba(255,255,255,0.08)] hover:bg-[rgba(255,255,255,0.12)]",
          "text-[#FFFFFF]",
          "border border-[rgba(255,255,255,0.06)]",
          "transition-all duration-200 ease-out",
        )}
        onClick={() => router.push("/workspace/new")}
      >
        New Project
      </Button>
      <NotificationDropdown userId={userId} />
      <UserMenu />
    </div>
  );
}

/**
 * Mobile menu using Sheet
 * DS v2 aligned: Elevated surface with consistent interactions
 */
function MobileMenu({
  items,
  user,
  onNavigate,
}: {
  items: NavItem[];
  user: { uid: string } | null;
  onNavigate: (href: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const router = useRouter();

  const handleSignOut = async () => {
    const { signOut } = useAuthStore.getState();
    await signOut();
    setOpen(false);
    router.push("/");
  };

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className={cn(
            "md:hidden",
            // DS v2: secondary text with hover to primary
            "text-[#A3A3A3] hover:text-[#FFFFFF]",
            "hover:bg-[rgba(255,255,255,0.05)]",
            "transition-all duration-200 ease-out",
          )}
          aria-label={open ? "Close menu" : "Open menu"}
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </Button>
      </SheetTrigger>
      <SheetContent
        side="right"
        className={cn(
          "w-[280px]",
          // DS v2: elevated surface with backdrop blur
          "border-[rgba(255,255,255,0.06)]",
          "bg-[#000000]/98 backdrop-blur-xl",
        )}
      >
        <nav className="flex flex-col gap-2 pt-8">
          {items.map((item) => {
            const isTwentySix = item.label === "'26";
            if (isTwentySix) {
              return (
                <div key={item.label} className="px-4 py-3">
                  <TwentySixLockBadge />
                </div>
              );
            }

            return (
              <button
                key={item.href}
                type="button"
                onClick={() => {
                  setOpen(false);
                  onNavigate(item.href);
                }}
                className={cn(
                  "w-full rounded-lg px-4 py-3 text-left text-base font-medium",
                  // DS v2: secondary text → primary on hover
                  "text-[#A3A3A3] hover:text-[#FFFFFF]",
                  "hover:bg-[rgba(255,255,255,0.05)]",
                  "transition-all duration-200 ease-out",
                )}
              >
                {item.label}
              </button>
            );
          })}

          {/* Divider - DS v2 border token */}
          <div className="my-4 h-px bg-[rgba(255,255,255,0.06)]" />

          {/* Auth actions */}
          {!user ? (
            <Button
              variant="default"
              size="lg"
              onClick={() => {
                setOpen(false);
                onNavigate("/signin");
              }}
              className="w-full mx-4"
            >
              Sign In
            </Button>
          ) : (
            <>
              <Button
                variant="default"
                size="lg"
                onClick={() => {
                  setOpen(false);
                  onNavigate("/workspace/new");
                }}
                className="mx-4 mb-2"
              >
                New Project
              </Button>
              <Button
                variant="outline"
                size="lg"
                onClick={() => void handleSignOut()}
                className={cn(
                  "mx-4",
                  // DS v2: outline button style
                  "border-[rgba(255,255,255,0.06)]",
                  "text-[#A3A3A3] hover:text-[#FFFFFF]",
                  "hover:bg-[rgba(255,255,255,0.05)]",
                )}
              >
                Sign Out
              </Button>
            </>
          )}
        </nav>
      </SheetContent>
    </Sheet>
  );
}

export function Navigation({
  variant = "default",
  className,
}: NavigationProps) {
  const { user } = useAuthStore();
  const pathname = usePathname();
  const router = useRouter();
  const shouldReduceMotion = useReducedMotion();

  // Build nav items based on auth state
  // Signed-in users get "My Projects" first for easy navigation back to dashboard
  const navItems = useMemo<NavItem[]>(() => {
    if (!user) {
      return [
        { label: "Home", href: "/" },
        { label: "Explore", href: "/dashboard/discover" },
        { label: "About", href: "/about" },
      ];
    }

    return [
      { label: "My Projects", href: "/dashboard", requiresAuth: true },
      { label: "Discover", href: "/dashboard/discover", requiresAuth: true },
      TWENTY_SIX_UNLOCKED
        ? { label: "Programs", href: "/programs" }
        : { label: "'26", href: "/26" },
    ];
  }, [user]);

  const handleNavigation = (href: string) => {
    router.push(href);
  };

  // Minimal variant - just logo and auth
  // DS v2: Clean header with glass morphism effect
  if (variant === "minimal") {
    return (
      <m.header
        className={cn(
          "sticky top-0 z-50",
          // DS v2: border and glass background
          "border-b border-[rgba(255,255,255,0.06)]",
          "bg-[#000000]/80 backdrop-blur-md",
          className,
        )}
        initial={shouldReduceMotion ? false : { opacity: 0, y: -8 }}
        {...(!shouldReduceMotion
          ? {
              animate: {
                opacity: 1,
                y: 0,
                transition: {
                  duration: durationSeconds.fast,
                  ease: easing.default,
                },
              },
            }
          : {})}
      >
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <button
            type="button"
            className={cn(
              "group flex items-center rounded-md px-1.5 py-1",
              "transition-all duration-200 ease-out",
              // DS v2: focus ring with accent color
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0070F3]/50",
            )}
            onClick={() => router.push(user ? "/dashboard" : "/")}
            aria-label={user ? "Go to dashboard" : "Buffalo Projects home"}
          >
            <AnimatedLogo size="md" />
          </button>
          <UserSection userId={user?.uid} />
        </div>
      </m.header>
    );
  }

  // Default variant - full navigation
  // DS v2: Full navigation with glass morphism and staggered entrance
  return (
    <m.header
      className={cn(
        "sticky top-0 z-50",
        // DS v2: border and glass background
        "border-b border-[rgba(255,255,255,0.06)]",
        "bg-[#000000]/80 backdrop-blur-md",
        className,
      )}
      initial={shouldReduceMotion ? false : { opacity: 0, y: -8 }}
      {...(!shouldReduceMotion
        ? {
            animate: {
              opacity: 1,
              y: 0,
              transition: {
                duration: durationSeconds.fast,
                ease: easing.default,
              },
            },
          }
        : {})}
      layout
    >
      {/* Skip to main content link for accessibility - DS v2 styled */}
      <a
        href="#main-content"
        className={cn(
          "sr-only focus:not-sr-only",
          "focus:absolute focus:left-4 focus:top-4 focus:z-[100]",
          "focus:rounded focus:px-4 focus:py-2",
          "focus:text-sm focus:text-[#FFFFFF]",
          "focus:bg-[#000000] focus:shadow-lg",
          "focus:border focus:border-[rgba(255,255,255,0.1)]",
        )}
      >
        Skip to main content
      </a>

      <div className="mx-auto grid h-16 max-w-6xl grid-cols-[auto_1fr_auto] items-center gap-4 px-4 sm:px-6 lg:px-8">
        {/* Logo/Brand */}
        <m.div
          initial={shouldReduceMotion ? false : { opacity: 0, x: -12 }}
          animate={shouldReduceMotion ? {} : { opacity: 1, x: 0 }}
          transition={{
            duration: durationSeconds.smooth,
            delay: durationSeconds.fast * 0.5,
          }}
        >
          <button
            type="button"
            className={cn(
              "group flex items-center rounded-md px-1.5 py-1",
              "transition-all duration-200 ease-out",
              // DS v2: focus ring with accent color
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0070F3]/50",
            )}
            onClick={() => router.push(user ? "/dashboard" : "/")}
            aria-label={user ? "Go to dashboard" : "Buffalo Projects home"}
          >
            <AnimatedLogo size="md" />
          </button>
        </m.div>

        {/* Desktop Navigation */}
        <nav className="hidden items-center justify-center md:flex">
          <NavItems
            items={navItems}
            shouldReduceMotion={Boolean(shouldReduceMotion)}
            pathname={pathname}
          />
        </nav>

        {/* User Section + Mobile Menu */}
        <div className="flex items-center justify-end gap-2">
          <div className="hidden md:flex">
            <UserSection userId={user?.uid} />
          </div>
          <div className="flex md:hidden items-center gap-2">
            <TwentySixLockBadge size="sm" />
            <MobileMenu
              items={navItems}
              user={user}
              onNavigate={handleNavigation}
            />
          </div>
        </div>
      </div>
    </m.header>
  );
}
