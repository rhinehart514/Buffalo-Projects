"use client";

import {
  IconLayoutDashboard,
  IconBriefcase,
  IconSettings,
  IconLogout,
  IconPlugConnected,
  IconChevronUp,
  IconExternalLink,
  IconBuilding,
  IconHammer,
} from "@tabler/icons-react";
import { AnimatePresence, m } from "framer-motion";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ComponentType, useCallback } from "react";
import { toast } from "sonner";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  SidebarSeparator,
  useSidebar,
} from "@/components/ui/sidebar";
import { useAuthStore } from "@/stores/authStore";

interface NavItem {
  title: string;
  href: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  icon: ComponentType<any>;
  match: string;
  exactMatch?: boolean;
}

// ── Nav sections ──────────────────────────────────────────────

interface NavSection {
  label?: string;
  items: NavItem[];
}

function getBuilderNavSections(builderHandle: string | null): NavSection[] {
  const sections: NavSection[] = [];

  if (builderHandle) {
    sections.push({
      items: [
        {
          title: "Your Page",
          href: `/b/${builderHandle}`,
          icon: IconExternalLink,
          match: `/b/${builderHandle}`,
        },
      ],
    });
  }

  sections.push(
    {
      label: "Studio",
      items: [
        {
          title: "Home",
          href: "/dashboard",
          icon: IconLayoutDashboard,
          match: "/dashboard",
          exactMatch: true,
        },
      ],
    },
    {
      label: "Discover",
      items: [
        {
          title: "Opportunities",
          href: "/dashboard/opportunities",
          icon: IconBriefcase,
          match: "/dashboard/opportunities",
        },
      ],
    },
    {
      label: "Connect",
      items: [
        {
          title: "Integrations",
          href: "/dashboard/integrations",
          icon: IconPlugConnected,
          match: "/dashboard/integrations",
        },
      ],
    },
  );

  return sections;
}

function getMentorNavSections(): NavSection[] {
  return [
    {
      label: "Overview",
      items: [
        {
          title: "Home",
          href: "/dashboard",
          icon: IconLayoutDashboard,
          match: "/dashboard",
          exactMatch: true,
        },
      ],
    },
    {
      label: "Manage",
      items: [
        {
          title: "Opportunities",
          href: "/dashboard/opportunities",
          icon: IconBriefcase,
          match: "/dashboard/opportunities",
        },
      ],
    },
  ];
}

// ── Transition config ─────────────────────────────────────────

const navTransition = {
  duration: 0.25,
  ease: [0.4, 0, 0.2, 1] as const,
};

export function AppSidebar() {
  const pathname = usePathname();
  const { user, signOut, builderHandle, mentorMode, setMentorMode } =
    useAuthStore();
  const { isMobile, setOpenMobile } = useSidebar();

  const handleSignOut = useCallback(() => {
    signOut().catch(() => toast.error("Couldn't sign out. Please try again."));
  }, [signOut]);

  const closeMobileOnNav = useCallback(() => {
    if (isMobile) {
      setOpenMobile(false);
    }
  }, [isMobile, setOpenMobile]);

  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(href + "/");

  const navSections = mentorMode
    ? getMentorNavSections()
    : getBuilderNavSections(builderHandle);
  const userInitial = user?.email?.charAt(0).toUpperCase() ?? "?";
  const displayName =
    user?.displayName || user?.email?.split("@")[0] || "Builder";

  return (
    <Sidebar collapsible="icon" className="border-r-0">
      {/* ── Header: brand ── */}
      <SidebarHeader className="px-3 py-4">
        <Link
          href="/dashboard"
          onClick={closeMobileOnNav}
          className="flex items-center gap-2 no-underline hover:no-underline group-data-[collapsible=icon]:justify-center"
        >
          <Image
            src="/logo.png"
            alt="Buffalo Projects"
            width={28}
            height={28}
            className="shrink-0 rounded-md"
          />
          <span className="text-sm font-medium text-sidebar-foreground tracking-tight group-data-[collapsible=icon]:hidden">
            Buffalo Projects
          </span>
        </Link>
      </SidebarHeader>

      <SidebarSeparator />

      {/* ── Mode toggle ── */}
      <div className="px-3 py-2 group-data-[collapsible=icon]:px-1.5">
        <button
          onClick={() => setMentorMode(!mentorMode)}
          className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-[10px] font-medium uppercase tracking-wider text-sidebar-foreground/40 transition-colors hover:bg-sidebar-accent hover:text-sidebar-foreground/60 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0"
        >
          {mentorMode ? (
            <>
              <IconBuilding
                size={14}
                stroke={1.5}
                className="shrink-0 text-primary/60"
              />
              <span className="group-data-[collapsible=icon]:hidden">
                Mentor / Org
              </span>
            </>
          ) : (
            <>
              <IconHammer
                size={14}
                stroke={1.5}
                className="shrink-0 text-primary/60"
              />
              <span className="group-data-[collapsible=icon]:hidden">
                Builder
              </span>
            </>
          )}
        </button>
      </div>

      {/* ── Main nav (animated on mode switch) ── */}
      <SidebarContent>
        <AnimatePresence mode="wait">
          <m.div
            key={mentorMode ? "mentor" : "builder"}
            initial={{ opacity: 0, x: mentorMode ? 16 : -16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: mentorMode ? -16 : 16 }}
            transition={navTransition}
          >
            {navSections.map((section, sIdx) => (
              <SidebarGroup key={section.label ?? `section-${sIdx}`}>
                {section.label && (
                  <p className="px-3 pt-3 pb-1 text-[10px] font-medium uppercase tracking-wider text-sidebar-foreground/40 group-data-[collapsible=icon]:hidden">
                    {section.label}
                  </p>
                )}
                <SidebarGroupContent>
                  <SidebarMenu>
                    {section.items.map((item) => {
                      const active = item.exactMatch
                        ? pathname === item.href
                        : isActive(item.match);
                      const isPageLink =
                        item.title === "Your Page" && builderHandle;
                      return (
                        <SidebarMenuItem key={item.title}>
                          <SidebarMenuButton
                            asChild
                            isActive={active}
                            tooltip={item.title}
                          >
                            <Link
                              href={item.href}
                              onClick={closeMobileOnNav}
                              className={
                                isPageLink
                                  ? "text-primary font-medium hover:text-primary"
                                  : undefined
                              }
                              {...(isPageLink
                                ? {
                                    target: "_blank",
                                    rel: "noopener noreferrer",
                                  }
                                : {})}
                            >
                              <item.icon
                                size={18}
                                stroke={1.5}
                                className={
                                  isPageLink ? "text-primary" : undefined
                                }
                              />
                              <span>{item.title}</span>
                            </Link>
                          </SidebarMenuButton>
                        </SidebarMenuItem>
                      );
                    })}
                  </SidebarMenu>
                </SidebarGroupContent>
              </SidebarGroup>
            ))}
          </m.div>
        </AnimatePresence>
      </SidebarContent>

      {/* ── Footer: settings + user ── */}
      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              asChild
              isActive={isActive("/dashboard/settings")}
              tooltip="Settings"
            >
              <Link href="/dashboard/settings" onClick={closeMobileOnNav}>
                <IconSettings size={18} stroke={1.5} />
                <span>Settings</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>

        <SidebarSeparator />

        {/* User section with dropdown */}
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <SidebarMenuButton size="lg" tooltip={user?.email ?? "Account"}>
                  <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-sidebar-primary/15 border border-sidebar-primary/20 text-[10px] font-medium text-sidebar-primary">
                    {userInitial}
                  </div>
                  <div className="flex flex-col gap-0.5 leading-none flex-1 min-w-0">
                    <span className="text-xs font-medium truncate">
                      {displayName}
                    </span>
                    <span className="text-[10px] text-sidebar-foreground/50 truncate">
                      {user?.email}
                    </span>
                  </div>
                  <IconChevronUp
                    size={14}
                    stroke={1.5}
                    className="text-sidebar-foreground/40 shrink-0"
                  />
                </SidebarMenuButton>
              </DropdownMenuTrigger>

              <DropdownMenuContent
                side="top"
                align="start"
                className="w-[--radix-dropdown-menu-trigger-width] min-w-56"
              >
                <DropdownMenuLabel className="font-normal">
                  <div className="flex flex-col gap-0.5">
                    <span className="text-sm font-medium">{displayName}</span>
                    <span className="text-xs text-muted-foreground">
                      {user?.email}
                    </span>
                  </div>
                </DropdownMenuLabel>

                <DropdownMenuSeparator />

                {builderHandle && (
                  <DropdownMenuItem asChild>
                    <Link
                      href={`/b/${builderHandle}`}
                      onClick={closeMobileOnNav}
                      className="cursor-pointer"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <IconExternalLink
                        size={14}
                        stroke={1.5}
                        className="mr-2"
                      />
                      Preview your page
                    </Link>
                  </DropdownMenuItem>
                )}

                <DropdownMenuItem asChild>
                  <Link
                    href="/dashboard/settings"
                    onClick={closeMobileOnNav}
                    className="cursor-pointer"
                  >
                    <IconSettings size={14} stroke={1.5} className="mr-2" />
                    Settings
                  </Link>
                </DropdownMenuItem>

                <DropdownMenuSeparator />

                <DropdownMenuItem
                  onClick={handleSignOut}
                  className="cursor-pointer text-destructive focus:text-destructive"
                >
                  <IconLogout size={14} stroke={1.5} className="mr-2" />
                  Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  );
}
