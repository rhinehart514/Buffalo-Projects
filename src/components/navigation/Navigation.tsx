"use client";

/**
 * Navigation - Unified navigation component
 *
 * "Effortless Premium" - Every interaction should feel:
 * - IN CONTROL: Immediate response to user input
 * - CONFIDENT: Clear feedback on what's happening
 * - DELIGHTED: Subtle polish that feels premium
 *
 * Features:
 * - Auth-aware navigation items
 * - Animated active route indicator (shared element)
 * - Press feedback on all interactive elements
 * - 44px minimum touch targets
 * - Keyboard-first focus management
 * - Reduced motion support
 *
 * Variants:
 * - default: Full navigation with all items
 * - minimal: Logo + auth only (for auth pages, editor)
 */

import {
  AnimatePresence,
  m,
  useReducedMotion,
  type Variants,
} from "framer-motion";
import type { Route } from "next";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { type ReactNode, useMemo, useState, useTransition } from "react";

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
  spring,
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

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// ANIMATION VARIANTS - DS v2 "Effortless Premium"
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

// Staggered list entrance
const listVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.06,
      delayChildren: 0.08,
    },
  },
};

// Individual item entrance
const itemVariants: Variants = {
  hidden: { opacity: 0, y: -8 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: durationSeconds.smooth,
      ease: easing.default,
    },
  },
};

// Press feedback - makes users feel IN CONTROL
const pressVariants: Variants = {
  idle: { scale: 1 },
  hover: { scale: 1.02 },
  tap: { scale: 0.97 },
};

// Mobile menu items with stagger
const mobileItemVariants: Variants = {
  hidden: { opacity: 0, x: 20 },
  visible: {
    opacity: 1,
    x: 0,
    transition: {
      duration: durationSeconds.smooth,
      ease: easing.default,
    },
  },
  exit: {
    opacity: 0,
    x: -10,
    transition: {
      duration: durationSeconds.fast,
    },
  },
};

const mobileListVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.05,
      delayChildren: 0.1,
    },
  },
  exit: {
    opacity: 0,
    transition: {
      staggerChildren: 0.03,
      staggerDirection: -1,
    },
  },
};

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// NAV LINK - Individual navigation item with all interactions
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

function NavLink({
  href,
  label,
  isActive,
  shouldReduceMotion,
}: {
  href: string;
  label: string;
  isActive: boolean;
  shouldReduceMotion: boolean;
}) {
  return (
    <m.div
      className="relative"
      variants={itemVariants}
      whileHover={shouldReduceMotion ? undefined : "hover"}
      whileTap={shouldReduceMotion ? undefined : "tap"}
    >
      <Link
        href={href as Route}
        className={cn(
          // Base - 44px minimum touch target
          "relative flex items-center justify-center",
          "min-h-[44px] min-w-[44px] px-3 py-2",
          "rounded-lg text-sm font-medium",
          // Transitions
          "transition-colors duration-200 ease-out",
          // Focus - keyboard users feel INCLUDED
          "focus-visible:outline-none focus-visible:ring-2",
          "focus-visible:ring-[#0070F3] focus-visible:ring-offset-2",
          "focus-visible:ring-offset-[#000000]",
          // States
          isActive
            ? "text-[#FFFFFF]"
            : "text-[#A3A3A3] hover:text-[#FFFFFF] hover:bg-[rgba(255,255,255,0.05)]",
        )}
      >
        <span className="relative z-10">{label}</span>
      </Link>

      {/* Animated active indicator - users feel CONFIDENT about where they are */}
      {isActive && (
        <m.span
          layoutId="nav-active-indicator"
          className="absolute bottom-0 left-2 right-2 h-0.5 rounded-full bg-[#0070F3]"
          transition={spring.default}
        />
      )}
    </m.div>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// NAV ITEMS LIST - Desktop navigation
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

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
      className="flex flex-row items-center gap-1 lg:gap-2"
      initial={shouldReduceMotion ? false : "hidden"}
      animate={shouldReduceMotion ? undefined : "visible"}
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
          <m.li key={item.label}>
            <NavLink
              href={item.href}
              label={item.label}
              isActive={isActive}
              shouldReduceMotion={shouldReduceMotion}
            />
          </m.li>
        );
      })}
    </m.ul>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// INTERACTIVE BUTTON - With press feedback
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

function InteractiveButton({
  children,
  onClick,
  variant = "ghost",
  size = "sm",
  className,
  disabled,
  ariaLabel,
  shouldReduceMotion,
}: {
  children: ReactNode;
  onClick: () => void;
  variant?: "ghost" | "default" | "outline";
  size?: "sm" | "lg";
  className?: string;
  disabled?: boolean;
  ariaLabel?: string;
  shouldReduceMotion: boolean;
}) {
  return (
    <m.div
      initial="idle"
      whileHover={shouldReduceMotion || disabled ? undefined : "hover"}
      whileTap={shouldReduceMotion || disabled ? undefined : "tap"}
      variants={pressVariants}
    >
      <Button
        variant={variant}
        size={size}
        onClick={onClick}
        disabled={disabled}
        aria-label={ariaLabel}
        className={cn(
          // Ensure 44px touch target
          "min-h-[44px] min-w-[44px]",
          className,
        )}
      >
        {children}
      </Button>
    </m.div>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// USER SECTION - Notifications, new project, user menu
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

function UserSection({
  userId,
  shouldReduceMotion,
}: {
  userId?: string;
  shouldReduceMotion: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const handleNavigation = (path: string) => {
    startTransition(() => {
      router.push(path);
    });
  };

  if (!userId) {
    return (
      <InteractiveButton
        onClick={() => handleNavigation("/signin")}
        shouldReduceMotion={shouldReduceMotion}
        disabled={isPending}
        className={cn(
          "text-[#A3A3A3] hover:text-[#FFFFFF]",
          "hover:bg-[rgba(255,255,255,0.05)]",
          isPending && "opacity-70",
        )}
      >
        {isPending ? "..." : "Sign In"}
      </InteractiveButton>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <InteractiveButton
        onClick={() => handleNavigation("/workspace/new")}
        shouldReduceMotion={shouldReduceMotion}
        disabled={isPending}
        className={cn(
          "hidden md:inline-flex",
          "bg-[rgba(255,255,255,0.08)] hover:bg-[rgba(255,255,255,0.12)]",
          "text-[#FFFFFF]",
          "border border-[rgba(255,255,255,0.06)]",
          isPending && "opacity-70",
        )}
      >
        {isPending ? "..." : "New Project"}
      </InteractiveButton>
      <NotificationDropdown userId={userId} />
      <UserMenu />
    </div>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// MOBILE MENU - Full-screen navigation with staggered animations
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

function MobileMenu({
  items,
  user,
  onNavigate,
  shouldReduceMotion,
  pathname,
}: {
  items: NavItem[];
  user: { uid: string } | null;
  onNavigate: (href: string) => void;
  shouldReduceMotion: boolean;
  pathname: string;
}) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const handleNavigation = (href: string) => {
    setOpen(false);
    startTransition(() => {
      onNavigate(href);
    });
  };

  const handleSignOut = async () => {
    const { signOut } = useAuthStore.getState();
    await signOut();
    setOpen(false);
    router.push("/");
  };

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <m.div
          initial="idle"
          whileHover={shouldReduceMotion ? undefined : "hover"}
          whileTap={shouldReduceMotion ? undefined : "tap"}
          variants={pressVariants}
        >
          <Button
            variant="ghost"
            size="sm"
            className={cn(
              "md:hidden",
              // 44px touch target
              "min-h-[44px] min-w-[44px]",
              "text-[#A3A3A3] hover:text-[#FFFFFF]",
              "hover:bg-[rgba(255,255,255,0.05)]",
            )}
            aria-label={open ? "Close menu" : "Open menu"}
          >
            <AnimatePresence mode="wait">
              {open ? (
                <m.span
                  key="close"
                  initial={{ rotate: -90, opacity: 0 }}
                  animate={{ rotate: 0, opacity: 1 }}
                  exit={{ rotate: 90, opacity: 0 }}
                  transition={{ duration: durationSeconds.fast }}
                >
                  <X className="h-5 w-5" />
                </m.span>
              ) : (
                <m.span
                  key="menu"
                  initial={{ rotate: 90, opacity: 0 }}
                  animate={{ rotate: 0, opacity: 1 }}
                  exit={{ rotate: -90, opacity: 0 }}
                  transition={{ duration: durationSeconds.fast }}
                >
                  <Menu className="h-5 w-5" />
                </m.span>
              )}
            </AnimatePresence>
          </Button>
        </m.div>
      </SheetTrigger>
      <SheetContent
        side="right"
        className={cn(
          "w-[300px]",
          "border-[rgba(255,255,255,0.06)]",
          "bg-[#000000]/98 backdrop-blur-xl",
        )}
      >
        <AnimatePresence>
          {open && (
            <m.nav
              className="flex flex-col gap-1 pt-8"
              initial="hidden"
              animate="visible"
              exit="exit"
              variants={mobileListVariants}
            >
              {items.map((item) => {
                const isTwentySix = item.label === "'26";
                const isActive =
                  pathname === item.href ||
                  (item.href !== "/" && pathname.startsWith(`${item.href}/`));

                if (isTwentySix) {
                  return (
                    <m.div
                      key={item.label}
                      className="px-4 py-3"
                      variants={mobileItemVariants}
                    >
                      <TwentySixLockBadge />
                    </m.div>
                  );
                }

                return (
                  <m.button
                    key={item.href}
                    type="button"
                    onClick={() => handleNavigation(item.href)}
                    disabled={isPending}
                    variants={mobileItemVariants}
                    whileTap={shouldReduceMotion ? undefined : { scale: 0.98 }}
                    className={cn(
                      // 44px touch target
                      "w-full min-h-[52px] rounded-xl px-4 py-3",
                      "text-left text-base font-medium",
                      "transition-colors duration-200",
                      // Focus
                      "focus-visible:outline-none focus-visible:ring-2",
                      "focus-visible:ring-[#0070F3] focus-visible:ring-inset",
                      // States
                      isActive
                        ? "text-[#FFFFFF] bg-[rgba(255,255,255,0.05)]"
                        : "text-[#A3A3A3] hover:text-[#FFFFFF] hover:bg-[rgba(255,255,255,0.05)]",
                      isPending && "opacity-70",
                    )}
                  >
                    <span className="flex items-center gap-3">
                      {item.label}
                      {isActive && (
                        <m.span
                          layoutId="mobile-active-dot"
                          className="h-1.5 w-1.5 rounded-full bg-[#0070F3]"
                          transition={spring.snappy}
                        />
                      )}
                    </span>
                  </m.button>
                );
              })}

              {/* Divider */}
              <m.div
                variants={mobileItemVariants}
                className="my-4 mx-4 h-px bg-[rgba(255,255,255,0.06)]"
              />

              {/* Auth actions */}
              {!user ? (
                <m.div variants={mobileItemVariants} className="px-4">
                  <Button
                    variant="default"
                    size="lg"
                    onClick={() => handleNavigation("/signin")}
                    disabled={isPending}
                    className="w-full min-h-[52px]"
                  >
                    {isPending ? "..." : "Sign In"}
                  </Button>
                </m.div>
              ) : (
                <>
                  <m.div variants={mobileItemVariants} className="px-4 pb-2">
                    <Button
                      variant="default"
                      size="lg"
                      onClick={() => handleNavigation("/workspace/new")}
                      disabled={isPending}
                      className="w-full min-h-[52px]"
                    >
                      {isPending ? "..." : "New Project"}
                    </Button>
                  </m.div>
                  <m.div variants={mobileItemVariants} className="px-4">
                    <Button
                      variant="outline"
                      size="lg"
                      onClick={() => void handleSignOut()}
                      className={cn(
                        "w-full min-h-[52px]",
                        "border-[rgba(255,255,255,0.06)]",
                        "text-[#A3A3A3] hover:text-[#FFFFFF]",
                        "hover:bg-[rgba(255,255,255,0.05)]",
                      )}
                    >
                      Sign Out
                    </Button>
                  </m.div>
                </>
              )}
            </m.nav>
          )}
        </AnimatePresence>
      </SheetContent>
    </Sheet>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// LOGO BUTTON - With hover lift effect
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

function LogoButton({
  onClick,
  ariaLabel,
  shouldReduceMotion,
}: {
  onClick: () => void;
  ariaLabel: string;
  shouldReduceMotion: boolean;
}) {
  return (
    <m.button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel}
      className={cn(
        "group flex items-center rounded-lg",
        // 44px touch target
        "min-h-[44px] min-w-[44px] p-1.5",
        "transition-all duration-200",
        // Focus
        "focus-visible:outline-none focus-visible:ring-2",
        "focus-visible:ring-[#0070F3] focus-visible:ring-offset-2",
        "focus-visible:ring-offset-[#000000]",
      )}
      initial="idle"
      whileHover={shouldReduceMotion ? undefined : { y: -1 }}
      whileTap={shouldReduceMotion ? undefined : { scale: 0.97 }}
      transition={spring.snappy}
    >
      <AnimatedLogo size="md" />
    </m.button>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// MAIN NAVIGATION COMPONENT
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export function Navigation({
  variant = "default",
  className,
}: NavigationProps) {
  const { user } = useAuthStore();
  const pathname = usePathname();
  const router = useRouter();
  const shouldReduceMotion = Boolean(useReducedMotion());

  // Build nav items based on auth state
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

  // Header animation
  const headerAnimation = !shouldReduceMotion
    ? {
        initial: { opacity: 0, y: -8 },
        animate: {
          opacity: 1,
          y: 0,
          transition: {
            duration: durationSeconds.fast,
            ease: easing.default,
          },
        },
      }
    : {};

  // Minimal variant - logo + auth only
  if (variant === "minimal") {
    return (
      <m.header
        className={cn(
          "sticky top-0 z-50",
          "border-b border-[rgba(255,255,255,0.06)]",
          "bg-[#000000]/80 backdrop-blur-md",
          className,
        )}
        {...headerAnimation}
      >
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <LogoButton
            onClick={() => router.push(user ? "/dashboard" : "/")}
            ariaLabel={user ? "Go to dashboard" : "Buffalo Projects home"}
            shouldReduceMotion={shouldReduceMotion}
          />
          <UserSection
            userId={user?.uid}
            shouldReduceMotion={shouldReduceMotion}
          />
        </div>
      </m.header>
    );
  }

  // Default variant - full navigation
  return (
    <m.header
      className={cn(
        "sticky top-0 z-50",
        "border-b border-[rgba(255,255,255,0.06)]",
        "bg-[#000000]/80 backdrop-blur-md",
        className,
      )}
      {...headerAnimation}
      layout
    >
      {/* Skip to main content - accessibility */}
      <a
        href="#main-content"
        className={cn(
          "sr-only focus:not-sr-only",
          "focus:absolute focus:left-4 focus:top-4 focus:z-[100]",
          "focus:rounded-lg focus:px-4 focus:py-2",
          "focus:text-sm focus:font-medium focus:text-[#FFFFFF]",
          "focus:bg-[#0070F3] focus:shadow-lg",
          "focus:outline-none",
        )}
      >
        Skip to main content
      </a>

      <div className="mx-auto grid h-16 max-w-6xl grid-cols-[auto_1fr_auto] items-center gap-4 px-4 sm:px-6 lg:px-8">
        {/* Logo */}
        <m.div
          initial={shouldReduceMotion ? false : { opacity: 0, x: -12 }}
          animate={shouldReduceMotion ? {} : { opacity: 1, x: 0 }}
          transition={{
            duration: durationSeconds.smooth,
            delay: durationSeconds.fast * 0.5,
          }}
        >
          <LogoButton
            onClick={() => router.push(user ? "/dashboard" : "/")}
            ariaLabel={user ? "Go to dashboard" : "Buffalo Projects home"}
            shouldReduceMotion={shouldReduceMotion}
          />
        </m.div>

        {/* Desktop Navigation */}
        <nav className="hidden items-center justify-center md:flex">
          <NavItems
            items={navItems}
            shouldReduceMotion={shouldReduceMotion}
            pathname={pathname}
          />
        </nav>

        {/* User Section + Mobile Menu */}
        <div className="flex items-center justify-end gap-2">
          <div className="hidden md:flex">
            <UserSection
              userId={user?.uid}
              shouldReduceMotion={shouldReduceMotion}
            />
          </div>
          <div className="flex md:hidden items-center gap-2">
            <TwentySixLockBadge size="sm" />
            <MobileMenu
              items={navItems}
              user={user}
              onNavigate={handleNavigation}
              shouldReduceMotion={shouldReduceMotion}
              pathname={pathname}
            />
          </div>
        </div>
      </div>
    </m.header>
  );
}
