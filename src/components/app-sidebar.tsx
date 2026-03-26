"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ComponentType, useCallback } from "react";
import {
  IconLayoutDashboard,
  IconBriefcase,
  IconFolders,
  IconSettings,
  IconLogout,
  IconUsers,
  IconUser,
  IconPlugConnected,
  IconHome,
  IconTool,
  IconUsersGroup,
  IconBook,
  IconArrowRight,
} from "@tabler/icons-react";
import { toast } from "sonner";

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  SidebarSeparator,
  useSidebar,
} from "@/components/ui/sidebar";
import { useAuthStore } from "@/stores/authStore";
import type { BuilderMode } from "@/types/accelerator";

interface NavItem {
  title: string;
  href: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  icon: ComponentType<any>;
  match: string;
  exactMatch?: boolean;
}

function getNavItems(): NavItem[] {
  return [
    {
      title: "Dashboard",
      href: "/dashboard",
      icon: IconLayoutDashboard,
      match: "/dashboard",
      exactMatch: true,
    },
    {
      title: "Profile",
      href: "/dashboard/profile",
      icon: IconUser,
      match: "/dashboard/profile",
    },
    {
      title: "Projects",
      href: "/dashboard/projects",
      icon: IconFolders,
      match: "/dashboard/projects",
    },
    {
      title: "Integrations",
      href: "/dashboard/integrations",
      icon: IconPlugConnected,
      match: "/dashboard/integrations",
    },
    {
      title: "Opportunities",
      href: "/dashboard/opportunities",
      icon: IconBriefcase,
      match: "/dashboard/opportunities",
    },
  ];
}

function getCohortNavItems(): NavItem[] {
  return [
    {
      title: "Cohort Home",
      href: "/dashboard/cohort",
      icon: IconHome,
      match: "/dashboard/cohort",
      exactMatch: true,
    },
    {
      title: "Tools",
      href: "/dashboard/cohort/tools",
      icon: IconTool,
      match: "/dashboard/cohort/tools",
    },
    {
      title: "My Pod",
      href: "/dashboard/cohort/pod",
      icon: IconUsersGroup,
      match: "/dashboard/cohort/pod",
    },
    {
      title: "Resources",
      href: "/dashboard/cohort/resources",
      icon: IconBook,
      match: "/dashboard/cohort/resources",
    },
  ];
}

export function AppSidebar() {
  const pathname = usePathname();
  const { user, signOut, builderMode } = useAuthStore();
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

  const navItems = getNavItems();
  const mode: BuilderMode = builderMode ?? "solo";
  const isCohort = mode === "cohort";

  const userInitial = user?.email?.charAt(0).toUpperCase() ?? "?";

  return (
    <Sidebar collapsible="icon" className="border-r-0">
      {/* ── Header: brand ── */}
      <SidebarHeader className="px-3 py-4">
        <Link
          href="/dashboard"
          onClick={closeMobileOnNav}
          className="flex items-center gap-2 no-underline hover:no-underline group-data-[collapsible=icon]:justify-center"
        >
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-sidebar-primary text-[10px] font-bold text-sidebar-primary-foreground">
            BP
          </div>
          <span className="text-sm font-medium text-sidebar-foreground tracking-tight group-data-[collapsible=icon]:hidden">
            Buffalo Projects
          </span>
        </Link>
      </SidebarHeader>

      <SidebarSeparator />

      {/* ── Main nav ── */}
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {navItems.map((item) => {
                const active = item.exactMatch
                  ? pathname === item.href
                  : isActive(item.match);
                return (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton
                      asChild
                      isActive={active}
                      tooltip={item.title}
                    >
                      <Link href={item.href} onClick={closeMobileOnNav}>
                        <item.icon size={18} stroke={1.5} />
                        <span>{item.title}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {/* ── Cohort section ── */}
        <SidebarSeparator />
        <SidebarGroup>
          <SidebarGroupLabel className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground group-data-[collapsible=icon]:hidden">
            {isCohort ? "Cohort" : "Spring 2026"}
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {isCohort ? (
                getCohortNavItems().map((item) => {
                  const active = item.exactMatch
                    ? pathname === item.href
                    : isActive(item.match);
                  return (
                    <SidebarMenuItem key={item.title}>
                      <SidebarMenuButton
                        asChild
                        isActive={active}
                        tooltip={item.title}
                      >
                        <Link href={item.href} onClick={closeMobileOnNav}>
                          <item.icon
                            size={18}
                            stroke={1.5}
                            className="text-primary"
                          />
                          <span>{item.title}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })
              ) : (
                <SidebarMenuItem>
                  <SidebarMenuButton asChild tooltip="Join the Cohort">
                    <Link href="/program" onClick={closeMobileOnNav}>
                      <IconUsers
                        size={18}
                        stroke={1.5}
                        className="text-primary"
                      />
                      <span className="flex items-center gap-1">
                        Join the Cohort
                        <IconArrowRight
                          size={14}
                          stroke={1.5}
                          className="text-primary"
                        />
                      </span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              )}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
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

        {/* User section */}
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton tooltip={user?.email ?? "Account"} size="lg">
              <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-sidebar-primary/15 border border-sidebar-primary/20 text-[10px] font-medium text-sidebar-primary">
                {userInitial}
              </div>
              <div className="flex flex-col gap-0.5 leading-none">
                <span className="text-xs font-medium truncate max-w-[140px]">
                  {user?.displayName || user?.email?.split("@")[0] || "Builder"}
                </span>
                <span className="text-[10px] text-sidebar-foreground/50 truncate max-w-[140px]">
                  {user?.email}
                </span>
              </div>
            </SidebarMenuButton>
            <SidebarMenuBadge>
              <button
                onClick={handleSignOut}
                className="text-sidebar-foreground/40 hover:text-red-400 transition-colors p-1"
                title="Sign out"
              >
                <IconLogout size={14} stroke={1.5} />
              </button>
            </SidebarMenuBadge>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  );
}
