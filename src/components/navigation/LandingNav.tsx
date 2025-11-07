"use client";

import { motion, useReducedMotion } from "framer-motion";
import { Menu, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { TwentySixLockBadge } from "@/components/common/TwentySixLockBadge";
import { UserMenu } from "@/components/common/UserMenu";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Button } from "@/components/ui-next";
import { useAuthStore } from "@/stores/authStore";

/**
 * Landing Navigation Component
 *
 * Features:
 * - PNG logo in top-left corner
 * - Auth-aware navigation items (different when signed in)
 * - '26 countdown badge with hover effect
 * - Sign In button (hidden when authenticated)
 * - UserMenu (shown when authenticated)
 * - Mobile responsive with hamburger menu
 * - Framer Motion animations with reduced-motion support
 */
export function LandingNav() {
  const router = useRouter();
  const { user } = useAuthStore();
  const shouldReduceMotion = useReducedMotion();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Navigation items that appear when authenticated
  const authenticatedNavItems = [
    { label: "Profile", href: "/profile" },
  ];

  const handleNavigation = (href: string) => {
    setMobileMenuOpen(false);
    router.push(href);
  };

  return (
    <motion.header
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
      {/* Skip to main content link for accessibility */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[100] focus:rounded focus:bg-background focus:px-4 focus:py-2 focus:text-sm focus:text-foreground focus:shadow-lg"
      >
        Skip to main content
      </a>

      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Left: Logo */}
        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0, x: -12 }}
          animate={shouldReduceMotion ? {} : { opacity: 1, x: 0 }}
          transition={{ duration: 0.3, delay: 0.1 }}
        >
          <Link
            href="/"
            className="group flex items-center gap-3 rounded-md border border-transparent bg-transparent px-1.5 py-1 text-sm font-medium text-foreground transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            aria-label="Buffalo Projects home"
          >
            <div className="relative h-12 w-12 overflow-hidden rounded-lg transition-transform duration-200 group-hover:scale-105">
              <Image
                src="/logo.png"
                alt="Buffalo Projects Logo"
                width={48}
                height={48}
                className="object-contain"
                priority
              />
            </div>
          </Link>
        </motion.div>

        {/* Center: Navigation Links */}
        <motion.nav
          className="hidden md:flex md:items-center md:gap-6 absolute left-1/2 -translate-x-1/2"
          initial={shouldReduceMotion ? false : { opacity: 0, y: -8 }}
          animate={shouldReduceMotion ? {} : { opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.2 }}
        >
          {/* Home link */}
          <motion.div
            whileHover={shouldReduceMotion ? {} : { y: -1 }}
            transition={{ type: "spring", stiffness: 400, damping: 25 }}
          >
            <Link
              href="/"
              className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
            >
              Home
            </Link>
          </motion.div>

          {/* '26 Navigation Item with Rainbow Badge */}
          <motion.div
            whileHover={shouldReduceMotion ? {} : { y: -1 }}
            transition={{ type: "spring", stiffness: 400, damping: 25 }}
          >
            <TwentySixLockBadge size="md" />
          </motion.div>

          {/* Authenticated nav items */}
          {user &&
            authenticatedNavItems.map((item, index) => (
              <motion.div
                key={item.href}
                initial={
                  shouldReduceMotion ? false : { opacity: 0, scale: 0.9 }
                }
                animate={shouldReduceMotion ? {} : { opacity: 1, scale: 1 }}
                transition={{ duration: 0.2, delay: 0.3 + index * 0.05 }}
                whileHover={shouldReduceMotion ? {} : { y: -1 }}
              >
                <Link
                  href={item.href}
                  className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
                >
                  {item.label}
                </Link>
              </motion.div>
            ))}
        </motion.nav>

        {/* Right: Auth Actions */}
        <motion.div
          className="hidden md:flex md:items-center md:gap-3"
          initial={shouldReduceMotion ? false : { opacity: 0, x: 12 }}
          animate={shouldReduceMotion ? {} : { opacity: 1, x: 0 }}
          transition={{ duration: 0.3, delay: 0.25 }}
        >
          {/* Sign In Button (hidden when authenticated) */}
          {!user && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => router.push("/signin")}
            >
              Sign In
            </Button>
          )}

          {/* User Menu (shown when authenticated) */}
          {user && <UserMenu />}
        </motion.div>

        {/* Mobile: Hamburger Menu */}
        <div className="flex items-center gap-3 md:hidden">
          {/* '26 Badge always visible on mobile */}
          <TwentySixLockBadge size="sm" />

          <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
            <SheetTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                className="md:hidden"
                aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
              >
                {mobileMenuOpen ? (
                  <X className="h-5 w-5" />
                ) : (
                  <Menu className="h-5 w-5" />
                )}
              </Button>
            </SheetTrigger>
            <SheetContent
              side="right"
              className="w-[280px] border-white/10 bg-background/98 backdrop-blur-xl"
            >
              <nav className="flex flex-col gap-4 pt-8">
                {/* Home link */}
                <button
                  type="button"
                  onClick={() => handleNavigation("/")}
                  className="w-full rounded-lg px-4 py-3 text-left text-base font-medium text-muted-foreground hover:bg-white/5 hover:text-foreground transition-all"
                >
                  Home
                </button>

                {/* Authenticated nav items */}
                {user &&
                  authenticatedNavItems.map((item) => (
                    <button
                      key={item.href}
                      type="button"
                      onClick={() => handleNavigation(item.href)}
                      className="w-full rounded-lg px-4 py-3 text-left text-base font-medium text-muted-foreground hover:bg-white/5 hover:text-foreground transition-all"
                    >
                      {item.label}
                    </button>
                  ))}

                {/* Divider */}
                <div className="my-2 h-px bg-border" />

                {/* Sign In Button (shown when not authenticated) */}
                {!user && (
                  <Button
                    variant="default"
                    size="lg"
                    onClick={() => handleNavigation("/signin")}
                    className="w-full"
                  >
                    Sign In
                  </Button>
                )}

                {/* User info section (shown when authenticated) */}
                {user && (
                  <div className="flex flex-col gap-3 px-4">
                    <div className="flex items-center gap-3">
                      <UserMenu />
                      <div className="flex flex-col">
                        <p className="text-sm font-semibold text-foreground">
                          {user.displayName ||
                            user.email?.split("@")[0] ||
                            "User"}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {user.email}
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </motion.header>
  );
}
