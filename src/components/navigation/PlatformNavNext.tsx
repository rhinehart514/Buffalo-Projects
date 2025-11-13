"use client";

import { m, useReducedMotion } from "framer-motion";
import type { Route } from "next";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useMemo } from "react";
import type React from "react";

import { AnimatedLogo } from "@/components/common/AnimatedLogo";
import { TwentySixLockBadge } from "@/components/common/TwentySixLockBadge";
import { UserMenu } from "@/components/common/UserMenu";
import { NotificationDropdown } from "@/components/notifications/NotificationDropdown";
import {
  Button,
  Sheet,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from "@/components/unified";
import { TWENTY_SIX_UNLOCKED } from "@/config/featureFlags";
import { Menu } from "@/icons";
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

function NavItems({
  items,
  closeOnSelect = false,
  shouldReduceMotion,
  pathname,
}: {
  items: NavItem[];
  closeOnSelect?: boolean;
  shouldReduceMotion: boolean;
  pathname: string;
}) {
  return (
    <m.ul
      className="flex flex-col gap-4 md:flex-row md:items-center md:gap-8"
      initial={shouldReduceMotion ? false : "hidden"}
      {...(!shouldReduceMotion ? { animate: "visible" as const } : {})}
      variants={listVariants}
    >
      {items.map((item) => {
        // Special case: treat /edit/* routes as part of Dashboard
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
              className="md:ml-4 lg:ml-6"
            >
              <TwentySixLockBadge />
            </m.li>
          );
        }
        const link = (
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
        );

        return (
          <m.li key={item.label} variants={itemVariants}>
            {closeOnSelect ? <SheetClose asChild>{link}</SheetClose> : link}
          </m.li>
        );
      })}
    </m.ul>
  );
}

export function PlatformNavNext() {
  const { user } = useAuthStore();
  const router = useRouter();
  const pathname = usePathname();
  const shouldReduceMotion = useReducedMotion();

  const navItems = useMemo<NavItem[]>(() => {
    // Dynamic navigation based on auth state
    if (!user) {
      // Public navigation for logged-out users
      return [
        { label: "Home", href: "/" },
        { label: "About", href: "/about" },
        { label: "Resources", href: "/resources" },
      ];
    }

    // Authenticated navigation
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
        <button
          type="button"
          className="group flex items-center rounded-md border border-transparent bg-transparent px-1.5 py-1 transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          onClick={() => {
            // Smart routing: logged in → dashboard, logged out → home
            router.push(user ? "/dashboard" : "/");
          }}
          aria-label={user ? "Go to dashboard" : "Buffalo Projects home"}
        >
          <AnimatedLogo size="md" />
        </button>

        <nav className="hidden items-center justify-center gap-8 md:flex">
          <NavItems
            items={navItems}
            shouldReduceMotion={Boolean(shouldReduceMotion)}
            pathname={pathname}
          />
        </nav>

        <div className="flex items-center justify-end gap-2">
          {user ? (
            <>
              <Button
                size="sm"
                className="hidden md:inline-flex"
                onClick={() => {
                  router.push("/dashboard");
                }}
              >
                New Project
              </Button>
              <NotificationDropdown userId={user.uid} />
              {/* Mentor mode hidden for launch - feature deferred to '26
              {user?.isMentor ? (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    router.push("/mentor");
                  }}
                >
                  Mentor
                </Button>
              ) : null}
              */}
              <UserMenu />
            </>
          ) : (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                router.push("/signin");
              }}
            >
              Sign In
            </Button>
          )}

          <Sheet>
            <SheetTrigger asChild>
              <Button
                variant="ghost"
                size="icon-sm"
                className="md:hidden"
                aria-label="Open navigation menu"
              >
                <Menu className="h-5 w-5" />
              </Button>
            </SheetTrigger>
            <SheetContent
              side="left"
              className="w-[280px] border-border bg-background/95"
            >
              <SheetHeader className="text-left">
                <SheetTitle className="font-display text-lg text-foreground">
                  Navigate
                </SheetTitle>
                {/* Provide an accessible description for the sheet/dialog */}
                <SheetDescription className="sr-only">
                  Site navigation menu with links to Explore, My Projects,
                  Resources, and About. Close the menu with the escape key or by
                  tapping outside.
                </SheetDescription>
              </SheetHeader>
              <div className="mt-6 flex flex-col gap-6">
                <NavItems
                  items={navItems}
                  shouldReduceMotion={Boolean(shouldReduceMotion)}
                  closeOnSelect
                  pathname={pathname}
                />
                <div className="flex flex-col gap-2">
                  {user ? (
                    <>
                      <SheetClose asChild>
                        <Button
                          onClick={() => {
                            router.push("/dashboard");
                          }}
                          block
                        >
                          New Project
                        </Button>
                      </SheetClose>
                      {/* Mentor mode hidden for launch - feature deferred to '26
                      {user?.isMentor ? (
                        <SheetClose asChild>
                          <Button
                            variant="ghost"
                            onClick={() => {
                              router.push("/mentor");
                            }}
                            block
                          >
                            Mentor Mode
                          </Button>
                        </SheetClose>
                      ) : null}
                      */}
                    </>
                  ) : (
                    <SheetClose asChild>
                      <Button
                        variant="ghost"
                        onClick={() => {
                          router.push("/signin");
                        }}
                        block
                      >
                        Sign In
                      </Button>
                    </SheetClose>
                  )}
                </div>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </m.header>
  );
}
