import { motion, useReducedMotion } from "framer-motion";
import { Menu } from "lucide-react";
import { useMemo, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { toast } from "sonner";

import { UserMenu } from "@/components/common/UserMenu";
import {
  Sheet,
  SheetContent,
  SheetTrigger,
  SheetHeader,
  SheetTitle,
  SheetClose,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui-next";
import { easings } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/authStore";
import { useWorkspaceStore } from "@/stores/workspaceStore";

interface NavItem {
  label: string;
  to: string;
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
}: {
  items: NavItem[];
  closeOnSelect?: boolean;
  shouldReduceMotion: boolean;
}) {
  return (
    <motion.ul
      className="flex flex-col gap-4 md:flex-row md:items-center md:gap-8"
      initial={shouldReduceMotion ? false : "hidden"}
      {...(!shouldReduceMotion ? { animate: "visible" as const } : {})}
      variants={listVariants}
    >
      {items.map((item) => (
        <motion.li key={item.label} variants={itemVariants}>
          {closeOnSelect ? (
            <SheetClose asChild>
              <NavLink
                to={item.to}
                className={({ isActive }) =>
                  cn(
                    "relative text-sm font-medium tracking-tight text-muted-foreground transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-primary focus-visible:ring-offset-background px-1 py-1",
                    isActive
                      ? "text-foreground after:absolute after:left-0 after:bottom-0 after:h-px after:w-full after:bg-primary"
                      : "hover:text-foreground",
                  )
                }
              >
                {item.label}
              </NavLink>
            </SheetClose>
          ) : (
            <NavLink
              to={item.to}
              className={({ isActive }) =>
                cn(
                  "relative text-sm font-medium tracking-tight text-muted-foreground transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-primary focus-visible:ring-offset-background px-1 py-1",
                  isActive
                    ? "text-foreground after:absolute after:left-0 after:bottom-0 after:h-px after:w-full after:bg-primary"
                    : "hover:text-foreground",
                )
              }
            >
              {item.label}
            </NavLink>
          )}
        </motion.li>
      ))}
    </motion.ul>
  );
}

export function PlatformNav() {
  const { user } = useAuthStore();
  const navigate = useNavigate();
  const shouldReduceMotion = useReducedMotion();
  const createWorkspace = useWorkspaceStore((state) => state.createWorkspace);
  const [creatingWorkspace, setCreatingWorkspace] = useState(false);

  const navItems = useMemo<NavItem[]>(() => {
    const items: NavItem[] = [
      { label: "Gallery", to: "/gallery" },
      { label: "Resources", to: "/resources" },
      { label: "About", to: "/about" },
    ];

    const dashboardPath = "/dashboard";
    items.push({
      label: "My Work",
      to: user
        ? dashboardPath
        : `/signin?redirect=${encodeURIComponent(dashboardPath)}`,
    });

    if (user) {
      items.push({ label: "Groups", to: "/groups" });
    }

    return items;
  }, [user]);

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
        void navigate("/dashboard");
        return;
      }
      void navigate(`/workspace/${workspace.code}`);
      toast.success("Workspace ready. Start building!");
    } catch (error) {
      console.error("Quick workspace create failed", error);
      toast.error("Unable to create workspace right now.");
      void navigate("/dashboard");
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
            void navigate("/");
          }}
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-glow transition-transform duration-200 group-hover:scale-105">
            B
          </span>
          <span className="hidden font-display text-sm font-semibold uppercase tracking-[0.32em] text-muted-foreground transition-colors duration-200 group-hover:text-foreground sm:inline">
            Buffalo Projects
          </span>
        </button>

        {/* Desktop navigation */}
        <nav
          className="hidden flex-1 items-center justify-center md:flex"
          aria-label="Main navigation"
        >
          <NavItems
            items={navItems}
            shouldReduceMotion={Boolean(shouldReduceMotion)}
          />
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          {!user && (
            <>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  void navigate("/signin");
                }}
                className="text-muted-foreground hover:text-foreground"
              >
                Sign in
              </Button>
              <Button
                size="sm"
                onClick={() => {
                  void navigate("/join");
                }}
                className="rounded-full px-4 shadow-soft"
              >
                Start a workspace
              </Button>
            </>
          )}
          {user && (
            <>
              <Button
                size="sm"
                variant="secondary"
                className="rounded-full bg-white/10 px-4 text-foreground hover:bg-white/20"
                onClick={() => {
                  void handleQuickWorkspace();
                }}
                disabled={creatingWorkspace}
              >
                {creatingWorkspace ? "Creating…" : "New workspace"}
              </Button>
              <UserMenu />
            </>
          )}
        </div>

        {/* Mobile navigation */}
        <div className="flex items-center gap-2 md:hidden">
          {user ? (
            <UserMenu />
          ) : (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                void navigate("/signin");
              }}
              className="text-muted-foreground hover:text-foreground"
            >
              Sign in
            </Button>
          )}
          <Sheet>
            <SheetTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Open menu"
                className="text-muted-foreground hover:text-foreground"
              >
                <Menu className="h-5 w-5" />
              </Button>
            </SheetTrigger>
            <SheetContent
              side="right"
              className="w-72 border-l border-white/10 bg-[#111622] text-foreground"
            >
              <SheetHeader className="mb-6">
                <SheetTitle className="text-left font-display text-lg text-foreground">
                  Navigation
                </SheetTitle>
              </SheetHeader>
              <nav aria-label="Mobile navigation" className="space-y-6">
                <NavItems
                  items={navItems}
                  closeOnSelect
                  shouldReduceMotion={Boolean(shouldReduceMotion)}
                />
                <div className="flex flex-col gap-3">
                  {!user ? (
                    <>
                      <SheetClose asChild>
                        <Button
                          onClick={() => {
                            void navigate("/join");
                          }}
                          className="rounded-full px-4 shadow-soft"
                        >
                          Start a workspace
                        </Button>
                      </SheetClose>
                      <SheetClose asChild>
                        <Button
                          variant="ghost"
                          onClick={() => {
                            void navigate("/signin");
                          }}
                          className="text-muted-foreground hover:text-foreground"
                        >
                          Sign in
                        </Button>
                      </SheetClose>
                    </>
                  ) : (
                    <Button
                      variant="secondary"
                      onClick={() => {
                        void handleQuickWorkspace();
                        // close handled by on success navigation
                      }}
                      disabled={creatingWorkspace}
                      className="rounded-full bg-white/10 text-foreground hover:bg-white/20"
                    >
                      {creatingWorkspace ? "Creating…" : "New workspace"}
                    </Button>
                  )}
                </div>
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </motion.header>
  );
}

export default PlatformNav;
