"use client";

import { AnimatePresence, m } from "framer-motion";
import {
  BarChart3,
  FolderOpen,
  Globe2,
  Link2,
  LogOut,
  MessageSquareText,
  Plug,
  Send,
  Settings,
  type LucideIcon,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { ANIMATIONS } from "@/lib/animations";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/authStore";

interface DockItem {
  href: string;
  label: string;
  icon: LucideIcon;
  exact?: boolean;
  external?: boolean;
}

const PRIMARY_NAV_ITEMS: DockItem[] = [
  {
    href: "/app",
    label: "Now",
    icon: MessageSquareText,
    exact: true,
  },
  { href: "/app/projects", label: "Projects", icon: FolderOpen },
  { href: "/app/sources", label: "Sources", icon: Plug },
  { href: "/app/use", label: "Use", icon: Send },
  { href: "/app/signals", label: "Signals", icon: BarChart3 },
];

const SECONDARY_NAV_ITEMS: DockItem[] = [
  { href: "/app/settings", label: "Settings", icon: Settings },
];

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
          ? "bg-primary-subtle text-primary ring-1 ring-primary/20"
          : "text-foreground-secondary hover:bg-glass-fill-elevated hover:text-foreground",
      )}
      aria-current={active ? "page" : undefined}
    >
      <Icon className="shrink-0" size={20} strokeWidth={1.75} />
      <AnimatePresence>
        {hovered && (
          <m.span
            initial={{ opacity: 0, x: -4 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -4 }}
            transition={ANIMATIONS.transition.micro}
            className="pointer-events-none absolute left-full ml-3 whitespace-nowrap rounded-md bg-surface-elevated/95 px-2.5 py-1.5 text-xs font-medium text-foreground shadow-xl ring-1 ring-glass-border backdrop-blur-xl"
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
          "hover:bg-glass-fill-strong",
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
              className="absolute bottom-0 left-full z-50 ml-3 w-64 rounded-xl bg-surface-elevated/95 p-3 shadow-2xl ring-1 ring-glass-border backdrop-blur-xl"
            >
              <div className="border-b border-glass-border pb-3">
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
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-foreground-secondary transition-colors hover:bg-glass-fill-elevated hover:text-foreground"
                  >
                    <Globe2 size={16} strokeWidth={1.75} />
                    Open project page
                  </a>
                )}
                {builderHandle && (
                  <Link
                    href={`/b/${builderHandle}/edit`}
                    onClick={() => setOpen(false)}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-foreground-secondary transition-colors hover:bg-glass-fill-elevated hover:text-foreground"
                  >
                    <Link2 size={16} strokeWidth={1.75} />
                    Edit project page
                  </Link>
                )}
                <Link
                  href="/app/sources"
                  onClick={() => setOpen(false)}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-foreground-secondary transition-colors hover:bg-glass-fill-elevated hover:text-foreground"
                >
                  <Plug size={16} strokeWidth={1.75} />
                  Sources
                </Link>
                <Link
                  href="/app/use"
                  onClick={() => setOpen(false)}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-foreground-secondary transition-colors hover:bg-glass-fill-elevated hover:text-foreground"
                >
                  <Send size={16} strokeWidth={1.75} />
                  Use project
                </Link>
                <Link
                  href="/app/settings"
                  onClick={() => setOpen(false)}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-foreground-secondary transition-colors hover:bg-glass-fill-elevated hover:text-foreground"
                >
                  <Settings size={16} strokeWidth={1.75} />
                  Settings
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    void handleSignOut();
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-foreground-secondary transition-colors hover:bg-glass-fill-elevated hover:text-foreground"
                >
                  <LogOut size={16} strokeWidth={1.75} />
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
  const primaryItems = PRIMARY_NAV_ITEMS;
  const secondaryItems = SECONDARY_NAV_ITEMS;

  return (
    <m.aside
      initial={{ opacity: 0, x: -12 }}
      animate={{ opacity: 1, x: 0 }}
      transition={ANIMATIONS.transition.butter}
      aria-label="Primary navigation"
      className={cn(
        "group/sidebar fixed inset-y-0 left-0 z-40 hidden w-20 flex-col items-center md:flex",
        "bg-surface-elevated/95 py-4",
        "border-r border-glass-border",
        "shadow-2xl backdrop-blur-surface",
      )}
    >
      <div className="flex min-h-0 flex-1 flex-col items-center">
        <Link
          href="/app"
          aria-label="Buffalo Projects"
          className="flex h-14 w-14 shrink-0 items-center justify-center"
        >
          <Image
            src="/logo.png"
            alt=""
            width={34}
            height={34}
            className="h-8 w-8 rounded-control"
            priority
          />
        </Link>

        <span className="my-0 h-px w-8 shrink-0 bg-divider" aria-hidden />

        <nav className="scrollbar-hide flex min-h-0 flex-1 flex-col items-center gap-0.5 overflow-y-auto py-1">
          {primaryItems.map((item) => (
            <div key={item.href} className="w-10">
              <DockButton item={item} active={isActive(pathname, item)} />
            </div>
          ))}
          <span className="my-1 h-px w-8 shrink-0 bg-divider" aria-hidden />
          {secondaryItems.map((item) => (
            <div key={item.href} className="w-10">
              <DockButton item={item} active={isActive(pathname, item)} />
            </div>
          ))}
        </nav>
      </div>

      <span className="my-0 h-px w-8 shrink-0 bg-divider" aria-hidden />

      <div className="flex h-14 w-14 shrink-0 items-center justify-center">
        <ProfileButton />
      </div>
    </m.aside>
  );
}

export function MobileCommandBar() {
  const pathname = usePathname();
  const items: DockItem[] = [
    {
      href: "/app",
      label: "Now",
      icon: MessageSquareText,
      exact: true,
    },
    { href: "/app/projects", label: "Projects", icon: FolderOpen },
    { href: "/app/sources", label: "Sources", icon: Plug },
    { href: "/app/use", label: "Use", icon: Send },
    { href: "/app/signals", label: "Signals", icon: BarChart3 },
  ];

  return (
    <nav
      aria-label="Mobile commands"
      className={cn(
        "fixed inset-x-3 bottom-3 z-50 grid grid-cols-5 gap-1 rounded-shell p-1 md:hidden",
        "bg-surface-elevated/95 ring-1 ring-inset ring-glass-border",
        "shadow-2xl backdrop-blur-xl",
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
              "flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-overlay text-[10px] font-medium transition-colors",
              active
                ? "bg-primary-subtle text-primary"
                : "text-foreground-secondary hover:bg-glass-fill-elevated hover:text-foreground",
            )}
          >
            <Icon size={18} strokeWidth={1.75} />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
