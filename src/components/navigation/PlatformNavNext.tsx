"use client";

import { motion, useReducedMotion } from "framer-motion";
import { Menu } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { UserMenu } from "@/components/common/UserMenu";
import { NotificationDropdown } from "@/components/notifications/NotificationDropdown";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { easings } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { isFirebaseConfigured } from "@/services/firebase";
import { useAuthStore } from "@/stores/authStore";
import { useWorkspaceStore } from "@/stores/workspaceStore";

interface NavItem {
  label: string;
  href: string;
  requiresAuth?: boolean;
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
    <motion.ul
      className="flex flex-col gap-4 md:flex-row md:items-center md:gap-8"
      initial={shouldReduceMotion ? false : "hidden"}
      {...(!shouldReduceMotion ? { animate: "visible" as const } : {})}
      variants={listVariants}
    >
      {items.map((item) => {
        const isActive =
          pathname === item.href ||
          (item.href !== "/" && pathname.startsWith(`${item.href}/`));
        const link = (
          <Link
            href={item.href as Route}
            className={cn(
              "relative text-sm font-medium tracking-tight text-muted-foreground transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-primary focus-visible:ring-offset-background px-1 py-1",
              isActive
                ? "text-foreground after:absolute after:left-0 after:bottom-0 after:h-px after:w-full after:bg-primary"
                : "hover:text-foreground",
            )}
          >
            {item.label}
          </Link>
        );

        return (
          <motion.li key={item.label} variants={itemVariants}>
            {closeOnSelect ? <SheetClose asChild>{link}</SheetClose> : link}
          </motion.li>
        );
      })}
    </motion.ul>
  );
}

export function PlatformNavNext() {
  const { user } = useAuthStore();
  const router = useRouter();
  const pathname = usePathname();
  const shouldReduceMotion = useReducedMotion();
  const createWorkspace = useWorkspaceStore((state) => state.createWorkspace);
  const [creatingWorkspace, setCreatingWorkspace] = useState(false);
  const [offlineMode, setOfflineMode] = useState(false);

  useEffect(() => {
    setOfflineMode(!isFirebaseConfigured);
  }, []);

  const navItems = useMemo<NavItem[]>(() => {
    const myProjectsPath = user ? "/studio" : "/signin?redirect=/studio";
    const baseItems: NavItem[] = [
      { label: "Explore", href: "/projects" },
      {
        label: "My Projects",
        href: offlineMode ? "/local" : myProjectsPath,
      },
      { label: "Collections", href: "/collections" },
      { label: "Resources", href: "/resources" },
      { label: "About", href: "/about" },
    ];

    if (user) {
      baseItems.splice(2, 0, {
        label: "Groups",
        href: "/groups",
        requiresAuth: true,
      });
    }

    return baseItems.filter((item) => !item.requiresAuth || Boolean(user));
  }, [user, offlineMode]);

  const handleQuickWorkspace = async () => {
    if (creatingWorkspace) {
      return;
    }

    try {
      setCreatingWorkspace(true);
      const workspace = await createWorkspace({
        projectName: "Untitled Project",
        description: "",
      });
      if (!workspace?.code) {
        toast.error("Workspace creation failed. Please try again.");
        router.push("/studio");
        return;
      }
      router.push(`/project/${workspace.code}`);
      toast.success("Workspace ready. Start building!");
    } catch (error) {
      console.error("Quick workspace create failed", error);
      toast.error("Unable to create workspace right now.");
      router.push("/studio");
    } finally {
      setCreatingWorkspace(false);
    }
  };

  return (
    <motion.header
      className="sticky top-0 z-50 border-b border-white/10 bg-[#0b0d0f]/80 backdrop-blur-xl"
      initial={shouldReduceMotion ? false : { opacity: 0, y: -16 }}
      {...(!shouldReduceMotion
        ? {
            animate: {
              opacity: 1,
              y: 0,
              transition: { duration: 0.4, ease: easings.easeOut },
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
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <button
          type="button"
          className="group flex items-center gap-3 rounded-full border border-transparent bg-transparent px-2 py-1 text-base font-semibold text-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          onClick={() => {
            router.push("/projects");
          }}
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-glow transition-transform duration-200 group-hover:scale-105">
            B
          </span>
          <span className="hidden font-display text-sm font-semibold uppercase tracking-[0.32em] text-muted-foreground transition-colors duration-200 group-hover:text-foreground sm:inline">
            Buffalo Projects
          </span>
        </button>

        <nav className="hidden items-center gap-8 md:flex">
          <NavItems
            items={navItems}
            shouldReduceMotion={Boolean(shouldReduceMotion)}
            pathname={pathname}
          />
        </nav>

        <div className="flex items-center gap-3">
          {user ? (
            <>
              <Button
                size="sm"
                className="hidden rounded-full px-4 text-xs uppercase tracking-[0.24em] md:inline-flex"
                onClick={() => {
                  router.push("/studio/new");
                }}
              >
                Create
              </Button>
              <NotificationDropdown userId={user.uid} />
              {user?.isMentor ? (
                <Button
                  size="sm"
                  variant="outline"
                  className="rounded-full px-4 text-xs uppercase tracking-[0.24em]"
                  onClick={() => {
                    router.push("/mentor");
                  }}
                >
                  Mentor Mode
                </Button>
              ) : null}
              <Button
                size="sm"
                variant="ghost"
                className="md:hidden"
                onClick={() => {
                  void handleQuickWorkspace();
                }}
              >
                New
              </Button>
              <UserMenu />
            </>
          ) : (
            <>
              <Button
                size="sm"
                variant="ghost"
                className="rounded-full px-4 text-xs uppercase tracking-[0.24em]"
                onClick={() => {
                  router.push("/signin");
                }}
              >
                Sign in
              </Button>
              <Button
                size="sm"
                className="hidden rounded-full px-4 text-xs uppercase tracking-[0.24em] md:inline-flex"
                onClick={() => {
                  router.push("/signup");
                }}
              >
                Join
              </Button>
            </>
          )}

          <Sheet>
            <SheetTrigger asChild>
              <Button
                variant="outline"
                size="icon"
                className="h-10 w-10 rounded-full border-white/10 bg-white/5 text-foreground hover:bg-white/10 md:hidden"
                aria-label="Open navigation menu"
              >
                <Menu className="h-5 w-5" />
              </Button>
            </SheetTrigger>
            <SheetContent
              side="left"
              className="w-[280px] border-white/10 bg-[#0b0d0f]/95"
            >
              <SheetHeader className="text-left">
                <SheetTitle className="font-display text-lg text-foreground">
                  Navigate
                </SheetTitle>
              </SheetHeader>
              <div className="mt-6 flex flex-col gap-6">
                <NavItems
                  items={navItems}
                  shouldReduceMotion={Boolean(shouldReduceMotion)}
                  closeOnSelect
                  pathname={pathname}
                />
                <div className="flex flex-col gap-3">
                  {user ? (
                    <>
                      <Button
                        onClick={() => {
                          router.push("/studio/new");
                        }}
                        className="rounded-full px-4 text-xs uppercase tracking-[0.24em]"
                      >
                        Create project
                      </Button>
                      {user?.isMentor ? (
                        <Button
                          variant="outline"
                          onClick={() => {
                            router.push("/mentor");
                          }}
                          className="rounded-full px-4 text-xs uppercase tracking-[0.24em]"
                        >
                          Mentor Mode
                        </Button>
                      ) : null}
                    </>
                  ) : (
                    <>
                      <Button
                        onClick={() => {
                          router.push("/signup");
                        }}
                        className="rounded-full px-4 text-xs uppercase tracking-[0.24em]"
                      >
                        Join Buffalo Projects
                      </Button>
                      <Button
                        variant="outline"
                        onClick={() => {
                          router.push("/signin");
                        }}
                        className="rounded-full px-4 text-xs uppercase tracking-[0.24em]"
                      >
                        Sign in
                      </Button>
                    </>
                  )}
                </div>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </motion.header>
  );
}
