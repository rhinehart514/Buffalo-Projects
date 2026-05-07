"use client";

import {
  IconChartBar,
  IconFolderFilled,
  IconLink,
  IconLayoutDashboard,
  IconLogout,
  IconMenu2,
  IconPencil,
  IconPlus,
  IconPuzzle,
  IconSettings,
  IconShare3,
  IconTargetArrow,
  IconUsersGroup,
  IconUser,
  IconWorld,
  type IconProps,
} from "@tabler/icons-react";
import { AnimatePresence, m } from "framer-motion";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ComponentType, useState } from "react";
import { toast } from "sonner";

import { ANIMATIONS } from "@/lib/animations";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/authStore";

interface DockItem {
  href: string;
  label: string;
  icon: ComponentType<IconProps>;
  exact?: boolean;
  external?: boolean;
}

const PRIMARY_NAV_ITEMS: DockItem[] = [
  {
    href: "/app",
    label: "Home",
    icon: IconLayoutDashboard,
    exact: true,
  },
  { href: "/app/proof", label: "My Page", icon: IconTargetArrow },
  { href: "/app/projects", label: "Work", icon: IconFolderFilled },
  { href: "/app/log", label: "Update", icon: IconPencil },
  { href: "/app/opportunities", label: "Opportunities", icon: IconWorld },
];

const SECONDARY_NAV_ITEMS: DockItem[] = [
  { href: "/app/analytics", label: "Analytics", icon: IconChartBar },
  {
    href: "/app/integrations",
    label: "Integrations",
    icon: IconPuzzle,
  },
  { href: "/app/profile", label: "Identity", icon: IconUser },
  { href: "/app/settings", label: "Settings", icon: IconSettings },
];

const COHORT_NAV_ITEM: DockItem = {
  href: "/app/cohort",
  label: "Cohort",
  icon: IconUsersGroup,
};

function isActive(pathname: string, item: DockItem): boolean {
  if (item.external) {
    return false;
  }
  if (item.exact) {
    return pathname === item.href;
  }
  return pathname === item.href || pathname.startsWith(item.href + "/");
}

function DockButton({ item, active }: { item: DockItem; active: boolean }) {
  const Icon = item.icon;
  const [hovered, setHovered] = useState(false);

  const content = (
    <m.span
      onHoverStart={() => setHovered(true)}
      onHoverEnd={() => setHovered(false)}
      whileTap={{ scale: 0.92 }}
      className={cn(
        "relative flex h-10 w-10 items-center justify-center rounded-xl transition-colors",
        active
          ? "bg-[var(--pen-accent-muted,#6BB8FF1A)] text-[var(--pen-accent,#6BB8FF)] ring-1 ring-[var(--pen-accent,#6BB8FF)]/20"
          : "text-[var(--pen-text-tertiary,#6B6F76)] hover:bg-white/[0.04] hover:text-foreground",
      )}
      aria-current={active ? "page" : undefined}
    >
      <Icon size={20} stroke={1.75} />
      <AnimatePresence>
        {hovered && (
          <m.span
            initial={{ opacity: 0, x: -4 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -4 }}
            transition={ANIMATIONS.transition.micro}
            className="pointer-events-none absolute left-full ml-3 whitespace-nowrap rounded-md bg-[#141A2CE8] px-2.5 py-1.5 text-xs font-medium text-foreground shadow-[0_4px_24px_rgba(0,0,0,0.3)] ring-1 ring-white/[0.08] backdrop-blur-xl"
          >
            {item.label}
          </m.span>
        )}
      </AnimatePresence>
    </m.span>
  );

  if (item.external) {
    return (
      <a
        href={item.href}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={item.label}
      >
        {content}
      </a>
    );
  }

  return (
    <Link href={item.href} aria-label={item.label}>
      {content}
    </Link>
  );
}

function ProfileButton() {
  const { user, signOut, builderHandle } = useAuthStore();
  const [open, setOpen] = useState(false);
  const initial = (user?.displayName || user?.email || "U")
    .charAt(0)
    .toUpperCase();

  const handleSignOut = async () => {
    try {
      await signOut();
    } catch {
      toast.error("Couldn't sign out. Try again.");
    }
  };

  return (
    <div className="relative">
      <m.button
        type="button"
        onClick={() => setOpen((v) => !v)}
        whileTap={{ scale: 0.92 }}
        aria-label="Account menu"
        aria-expanded={open}
        className={cn(
          "flex h-8 w-8 items-center justify-center overflow-hidden rounded-full bg-white/[0.08] text-xs font-semibold text-foreground ring-1 ring-inset ring-white/[0.1] transition-colors",
          "hover:bg-white/[0.12]",
        )}
      >
        {user?.photoURL ? (
          <Image
            src={user.photoURL}
            alt=""
            width={32}
            height={32}
            className="h-full w-full object-cover"
            unoptimized
          />
        ) : (
          initial
        )}
      </m.button>

      <AnimatePresence>
        {open && (
          <>
            <button
              type="button"
              aria-label="Close menu"
              onClick={() => setOpen(false)}
              className="fixed inset-0 z-40 cursor-default"
            />
            <m.div
              initial={{ opacity: 0, x: -8, scale: 0.98 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: -8, scale: 0.98 }}
              transition={ANIMATIONS.transition.micro}
              className="absolute bottom-0 left-full z-50 ml-3 w-64 rounded-xl bg-[#141A2CF0] p-3 shadow-[0_12px_48px_rgba(0,0,0,0.45)] ring-1 ring-white/[0.08] backdrop-blur-xl"
            >
              <div className="border-b border-white/[0.06] pb-3">
                <p className="truncate text-sm font-medium text-foreground">
                  {user?.displayName || user?.email?.split("@")[0] || "Builder"}
                </p>
                {user?.email && (
                  <p className="truncate text-xs text-foreground-secondary">
                    {user.email}
                  </p>
                )}
              </div>
              <div className="pt-2">
                {builderHandle && (
                  <a
                    href={`/b/${builderHandle}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setOpen(false)}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-foreground-secondary transition-colors hover:bg-white/[0.04] hover:text-foreground"
                  >
                    <IconWorld size={16} stroke={1.75} />
                    Your public page
                  </a>
                )}
                {builderHandle && (
                  <Link
                    href={`/b/${builderHandle}/edit`}
                    onClick={() => setOpen(false)}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-foreground-secondary transition-colors hover:bg-white/[0.04] hover:text-foreground"
                  >
                    <IconLink size={16} stroke={1.75} />
                    Edit public page
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    void handleSignOut();
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-foreground-secondary transition-colors hover:bg-white/[0.04] hover:text-foreground"
                >
                  <IconLogout size={16} stroke={1.75} />
                  Sign out
                </button>
              </div>
            </m.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

export function SidebarDock() {
  const pathname = usePathname();
  const { builderMode } = useAuthStore();
  const primaryItems = PRIMARY_NAV_ITEMS;
  const cohortItems = builderMode === "cohort" ? [COHORT_NAV_ITEM] : [];
  const secondaryItems = SECONDARY_NAV_ITEMS;

  return (
    <m.aside
      initial={{ opacity: 0, x: -12 }}
      animate={{ opacity: 1, x: 0 }}
      transition={ANIMATIONS.transition.butter}
      aria-label="Primary navigation"
      className={cn(
        "fixed left-5 top-1/2 z-40 hidden w-[60px] -translate-y-1/2 flex-col items-center rounded-[28px] md:flex",
        "bg-[var(--pen-surface-elevated,#1A1C1F)] py-4",
        "ring-1 ring-inset ring-white/[0.08]",
        "shadow-[0_4px_48px_4px_rgba(0,0,0,0.32),inset_0_1px_0_rgba(255,255,255,0.06)]",
      )}
    >
      <Link
        href="/app"
        aria-label="Buffalo Projects"
        className="flex h-14 w-14 items-center justify-center"
      >
        <span className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-gradient-to-br from-[#3B82F6] to-[#60A5FA] text-sm font-bold text-white shadow-[0_2px_12px_rgba(59,130,246,0.45)]">
          B
        </span>
      </Link>

      <span className="my-0 h-px w-8 bg-white/[0.04]" aria-hidden />

      <nav className="flex flex-col items-center gap-0.5 py-1">
        {primaryItems.map((item) => (
          <DockButton
            key={item.href}
            item={item}
            active={isActive(pathname, item)}
          />
        ))}
        {cohortItems.length > 0 && (
          <span className="my-1 h-px w-8 bg-white/[0.04]" aria-hidden />
        )}
        {cohortItems.map((item) => (
          <DockButton
            key={item.href}
            item={item}
            active={isActive(pathname, item)}
          />
        ))}
        <span className="my-1 h-px w-8 bg-white/[0.04]" aria-hidden />
        {secondaryItems.map((item) => (
          <DockButton
            key={item.href}
            item={item}
            active={isActive(pathname, item)}
          />
        ))}
      </nav>

      <span className="my-0 h-px w-8 bg-white/[0.04]" aria-hidden />

      <div className="flex h-14 w-14 items-center justify-center">
        <ProfileButton />
      </div>
    </m.aside>
  );
}

export function MobileCommandBar() {
  const pathname = usePathname();
  const { builderHandle } = useAuthStore();
  const shareHref = builderHandle ? `/b/${builderHandle}` : "/app/proof";
  const items: DockItem[] = [
    {
      href: "/app",
      label: "Home",
      icon: IconLayoutDashboard,
      exact: true,
    },
    { href: "/app/proof", label: "Proof", icon: IconTargetArrow },
    { href: "/app/projects/new", label: "Add", icon: IconPlus },
    { href: shareHref, label: "Share", icon: IconShare3 },
    { href: "/app/settings", label: "Menu", icon: IconMenu2 },
  ];

  return (
    <nav
      aria-label="Mobile commands"
      className={cn(
        "fixed inset-x-3 bottom-3 z-50 grid grid-cols-5 gap-1 rounded-[22px] p-1 md:hidden",
        "bg-[var(--pen-surface-elevated,#1A1C1F)] ring-1 ring-inset ring-white/[0.08]",
        "shadow-[0_8px_40px_rgba(0,0,0,0.38)] backdrop-blur-xl",
      )}
    >
      {items.map((item) => {
        const Icon = item.icon;
        const active = isActive(pathname, item);
        return (
          <Link
            key={`${item.href}-${item.label}`}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-[18px] text-[10px] font-medium transition-colors",
              item.label === "Add"
                ? "bg-primary text-primary-foreground"
                : active
                  ? "bg-[var(--pen-accent-muted,#6BB8FF1A)] text-[var(--pen-accent,#6BB8FF)]"
                  : "text-[var(--pen-text-tertiary,#6B6F76)] hover:bg-white/[0.04] hover:text-foreground",
            )}
          >
            <Icon size={18} stroke={1.75} />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
