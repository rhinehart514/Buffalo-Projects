"use client";

import {
  IconLayoutDashboard,
  IconBriefcase,
  IconSettings,
  IconLogout,
  IconPlugConnected,
  IconExternalLink,
  IconFolder,
  IconStar,
  IconMessageCircle,
} from "@tabler/icons-react";
import { m, AnimatePresence } from "framer-motion";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ComponentType, useCallback, useState } from "react";
import { toast } from "sonner";

import { SPRING } from "@/lib/animations";
import { useAuthStore } from "@/stores/authStore";

// ── Types ────────────────────────────────────────────────────────────

interface DockItem {
  title: string;
  href: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  icon: ComponentType<any>;
  match: string;
  exactMatch?: boolean;
  external?: boolean;
}

// ── Dock Icon Button ─────────────────────────────────────────────────

function DockIcon({
  item,
  isActive,
  onClick,
}: {
  item: DockItem;
  isActive: boolean;
  onClick?: () => void;
}) {
  const [hovered, setHovered] = useState(false);

  const content = (
    <m.div
      className="relative flex items-center justify-center"
      onHoverStart={() => setHovered(true)}
      onHoverEnd={() => setHovered(false)}
    >
      <m.div
        className={`flex h-9 w-9 items-center justify-center rounded-xl transition-colors ${
          isActive
            ? "bg-primary/15 text-primary"
            : "text-muted-foreground hover:bg-foreground/[0.06] hover:text-foreground"
        }`}
        whileHover={{ scale: 1.15 }}
        whileTap={{ scale: 0.92 }}
        transition={SPRING.quick}
      >
        <item.icon size={18} stroke={1.5} />
      </m.div>

      {/* Active indicator dot */}
      {isActive && (
        <m.div
          layoutId="dock-active"
          className="absolute -left-[11px] h-1.5 w-1.5 rounded-full bg-primary"
          transition={SPRING.butter}
        />
      )}

      {/* Tooltip */}
      <AnimatePresence>
        {hovered && (
          <m.div
            initial={{ opacity: 0, x: -4, scale: 0.96 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: -4, scale: 0.96 }}
            transition={{ duration: 0.12, ease: [0.16, 1, 0.3, 1] }}
            className="absolute left-[calc(100%+10px)] z-50 whitespace-nowrap rounded-md bg-popover/95 backdrop-blur-sm border border-border px-2.5 py-1 text-xs font-medium text-popover-foreground shadow-lg"
          >
            {item.title}
          </m.div>
        )}
      </AnimatePresence>
    </m.div>
  );

  if (item.external) {
    return (
      <a
        href={item.href}
        target="_blank"
        rel="noopener noreferrer"
        onClick={onClick}
        className="no-underline"
      >
        {content}
      </a>
    );
  }

  return (
    <Link href={item.href} onClick={onClick} className="no-underline">
      {content}
    </Link>
  );
}

// ── Main Dock ────────────────────────────────────────────────────────

export function AppDock() {
  const pathname = usePathname();
  const { user, signOut, builderHandle } = useAuthStore();
  const [avatarHovered, setAvatarHovered] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);

  const handleSignOut = useCallback(() => {
    signOut().catch(() => toast.error("Couldn't sign out. Please try again."));
  }, [signOut]);

  const isActive = (item: DockItem) =>
    item.exactMatch
      ? pathname === item.href
      : pathname === item.href || pathname.startsWith(item.href + "/");

  // ── Nav items ──────────────────────────────────────────────────────

  const mainItems: DockItem[] = [
    {
      title: "Home",
      href: "/dashboard",
      icon: IconLayoutDashboard,
      match: "/dashboard",
      exactMatch: true,
    },
    {
      title: "Projects",
      href: "/dashboard/projects",
      icon: IconFolder,
      match: "/dashboard/projects",
    },
    {
      title: "Vouches",
      href: "/dashboard/vouches",
      icon: IconStar,
      match: "/dashboard/vouches",
    },
    {
      title: "Opportunities",
      href: "/dashboard/opportunities",
      icon: IconBriefcase,
      match: "/dashboard/opportunities",
    },
    {
      title: "Messages",
      href: "/dashboard/messages",
      icon: IconMessageCircle,
      match: "/dashboard/messages",
    },
    {
      title: "Integrations",
      href: "/dashboard/integrations",
      icon: IconPlugConnected,
      match: "/dashboard/integrations",
    },
  ];

  const bottomItems: DockItem[] = [
    {
      title: "Settings",
      href: "/dashboard/settings",
      icon: IconSettings,
      match: "/dashboard/settings",
    },
  ];

  if (builderHandle) {
    bottomItems.unshift({
      title: "Your Page",
      href: `/b/${builderHandle}`,
      icon: IconExternalLink,
      match: `/b/${builderHandle}`,
      external: true,
    });
  }

  const userInitial = user?.email?.charAt(0).toUpperCase() ?? "?";

  return (
    <m.nav
      initial={{ opacity: 0, x: -8 }}
      animate={{ opacity: 1, x: 0 }}
      transition={SPRING.butter}
      className="fixed left-0 top-0 z-40 flex h-dvh w-[52px] flex-col items-center border-r border-border/40 bg-background py-3"
    >
      {/* ── Logo ──────────────────────────────────────────── */}
      <Link
        href="/dashboard"
        className="mb-4 flex h-9 w-9 items-center justify-center rounded-xl transition-opacity hover:opacity-80"
      >
        <Image
          src="/logo.png"
          alt="Buffalo Projects"
          width={24}
          height={24}
          className="rounded-md"
        />
      </Link>

      {/* Separator */}
      <div className="mx-auto mb-3 h-px w-5 bg-border/50" />

      {/* ── Main nav ──────────────────────────────────────── */}
      <div className="flex flex-1 flex-col items-center gap-1">
        {mainItems.map((item) => (
          <DockIcon key={item.href} item={item} isActive={isActive(item)} />
        ))}
      </div>

      {/* ── Bottom nav ────────────────────────────────────── */}
      <div className="flex flex-col items-center gap-1">
        {bottomItems.map((item) => (
          <DockIcon key={item.href} item={item} isActive={isActive(item)} />
        ))}

        {/* Separator */}
        <div className="mx-auto my-1.5 h-px w-5 bg-border/50" />

        {/* ── User avatar ─────────────────────────────────── */}
        <div className="relative">
          <m.button
            onClick={() => setShowUserMenu((v) => !v)}
            onHoverStart={() => setAvatarHovered(true)}
            onHoverEnd={() => setAvatarHovered(false)}
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.92 }}
            transition={SPRING.quick}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 border border-primary/20 text-[10px] font-medium text-primary cursor-pointer"
          >
            {userInitial}
          </m.button>

          {/* Avatar tooltip */}
          <AnimatePresence>
            {avatarHovered && !showUserMenu && (
              <m.div
                initial={{ opacity: 0, x: -4, scale: 0.96 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, x: -4, scale: 0.96 }}
                transition={{ duration: 0.12, ease: [0.16, 1, 0.3, 1] }}
                className="absolute left-[calc(100%+10px)] bottom-0 z-50 whitespace-nowrap rounded-md bg-popover/95 backdrop-blur-sm border border-border px-2.5 py-1 text-xs font-medium text-popover-foreground shadow-lg"
              >
                {user?.email}
              </m.div>
            )}
          </AnimatePresence>

          {/* User menu */}
          <AnimatePresence>
            {showUserMenu && (
              <>
                {/* Backdrop */}
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setShowUserMenu(false)}
                />
                <m.div
                  initial={{ opacity: 0, x: -4, scale: 0.95 }}
                  animate={{ opacity: 1, x: 0, scale: 1 }}
                  exit={{ opacity: 0, x: -4, scale: 0.95 }}
                  transition={{ duration: 0.15, ease: [0.16, 1, 0.3, 1] }}
                  className="absolute left-[calc(100%+8px)] bottom-0 z-50 w-48 rounded-lg bg-popover/95 backdrop-blur-sm border border-border p-1 shadow-xl"
                >
                  <div className="px-2.5 py-2 border-b border-border/50 mb-1">
                    <p className="text-xs font-medium text-foreground truncate">
                      {user?.displayName || user?.email?.split("@")[0]}
                    </p>
                    <p className="text-[10px] text-muted-foreground truncate">
                      {user?.email}
                    </p>
                  </div>

                  <button
                    onClick={() => {
                      handleSignOut();
                      setShowUserMenu(false);
                    }}
                    className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-xs text-destructive hover:bg-destructive/10 transition-colors cursor-pointer"
                  >
                    <IconLogout size={14} stroke={1.5} />
                    Sign out
                  </button>
                </m.div>
              </>
            )}
          </AnimatePresence>
        </div>
      </div>
    </m.nav>
  );
}
