"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback } from "react";
import {
  IconFileDescription,
  IconLayoutDashboard,
  IconBriefcase,
  IconPencil,
  IconFolders,
  IconSettings,
  IconLogout,
  IconUsers,
  IconHeartHandshake,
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

export function AppSidebar() {
  const pathname = usePathname();
  const { user, signOut, builderHandle } = useAuthStore();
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

  const proofPageHref = builderHandle ? `/b/${builderHandle}` : "/dashboard";

  const navItems = [
    {
      title: "Proof Page",
      href: proofPageHref,
      icon: IconFileDescription,
      match: "/b",
    },
    {
      title: "Dashboard",
      href: "/dashboard",
      icon: IconLayoutDashboard,
      match: "/dashboard",
      exactMatch: true,
    },
    {
      title: "Log Work",
      href: "/dashboard/log",
      icon: IconPencil,
      match: "/dashboard/log",
    },
    {
      title: "Projects",
      href: "/dashboard/projects",
      icon: IconFolders,
      match: "/dashboard/projects",
    },
    {
      title: "Opportunities",
      href: "/dashboard/opportunities",
      icon: IconBriefcase,
      match: "/dashboard/opportunities",
    },
  ];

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

        {/* ── Cohort section — colorful, separated ── */}
        <SidebarSeparator />
        <SidebarGroup>
          <SidebarGroupLabel className="text-[10px] font-semibold uppercase tracking-widest group-data-[collapsible=icon]:hidden">
            <span className="bg-gradient-to-r from-blue-400 via-violet-400 to-emerald-400 bg-clip-text text-transparent">
              Spring 2026 Cohort
            </span>
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton
                  asChild
                  tooltip="Participate"
                  className="group/cohort"
                >
                  <Link href="/apply" onClick={closeMobileOnNav}>
                    <IconUsers
                      size={18}
                      stroke={1.5}
                      className="text-blue-400 group-hover/cohort:text-blue-300 transition-colors"
                    />
                    <span className="bg-gradient-to-r from-blue-400 to-violet-400 bg-clip-text text-transparent font-medium">
                      Participate
                    </span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton
                  asChild
                  tooltip="Mentor"
                  className="group/cohort"
                >
                  <Link href="/mentor" onClick={closeMobileOnNav}>
                    <IconHeartHandshake
                      size={18}
                      stroke={1.5}
                      className="text-emerald-400 group-hover/cohort:text-emerald-300 transition-colors"
                    />
                    <span className="bg-gradient-to-r from-emerald-400 to-teal-400 bg-clip-text text-transparent font-medium">
                      Mentor
                    </span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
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
