"use client";

import {
  IconLayoutDashboard,
  IconBriefcase,
  IconFolders,
  IconSettings,
  IconLogout,
  IconPlugConnected,
  IconUsers,
  IconArrowRight,
  IconHeart,
  IconMessageCircle,
  IconEye,
  IconUser,
  IconChevronUp,
} from "@tabler/icons-react";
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
  SidebarGroupLabel,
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

export function AppSidebar() {
  const pathname = usePathname();
  const { user, signOut, mentorMode, setMentorMode } = useAuthStore();
  const { isMobile, setOpenMobile } = useSidebar();

  const handleSignOut = useCallback(() => {
    signOut().catch(() => toast.error("Couldn't sign out. Please try again."));
  }, [signOut]);

  const closeMobileOnNav = useCallback(() => {
    if (isMobile) {
      setOpenMobile(false);
    }
  }, [isMobile, setOpenMobile]);

  const toggleMentorMode = useCallback(() => {
    const next = !mentorMode;
    setMentorMode(next);
    toast.success(next ? "Mentor mode on" : "Mentor mode off");
  }, [mentorMode, setMentorMode]);

  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(href + "/");

  const navItems = getNavItems();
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
            src="/favicon.svg"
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
            Cohort
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton asChild tooltip="Program">
                  <Link href="/program" onClick={closeMobileOnNav}>
                    <IconUsers
                      size={18}
                      stroke={1.5}
                      className="text-primary"
                    />
                    <span className="flex items-center gap-1">
                      Program
                      <IconArrowRight
                        size={14}
                        stroke={1.5}
                        className="text-primary"
                      />
                    </span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {/* ── Mentor section (visible when mentor mode is on) ── */}
        {mentorMode && (
          <>
            <SidebarSeparator />
            <SidebarGroup>
              <SidebarGroupLabel className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground group-data-[collapsible=icon]:hidden">
                Mentor
              </SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  <SidebarMenuItem>
                    <SidebarMenuButton tooltip="Give Feedback — coming soon">
                      <IconMessageCircle
                        size={18}
                        stroke={1.5}
                        className="text-amber-400/50"
                      />
                      <span className="flex items-center gap-2 text-muted-foreground">
                        Give Feedback
                        <span className="rounded-full bg-secondary px-1.5 py-0.5 text-[8px] font-medium uppercase tracking-wider">
                          soon
                        </span>
                      </span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                  <SidebarMenuItem>
                    <SidebarMenuButton tooltip="Review Builders — coming soon">
                      <IconEye
                        size={18}
                        stroke={1.5}
                        className="text-amber-400/50"
                      />
                      <span className="flex items-center gap-2 text-muted-foreground">
                        Review Builders
                        <span className="rounded-full bg-secondary px-1.5 py-0.5 text-[8px] font-medium uppercase tracking-wider">
                          soon
                        </span>
                      </span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          </>
        )}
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

                <DropdownMenuItem asChild>
                  <Link
                    href="/dashboard/profile"
                    onClick={closeMobileOnNav}
                    className="cursor-pointer"
                  >
                    <IconUser size={14} stroke={1.5} className="mr-2" />
                    Your Project Page
                  </Link>
                </DropdownMenuItem>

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
                  onClick={toggleMentorMode}
                  className="cursor-pointer"
                >
                  <IconHeart
                    size={14}
                    stroke={1.5}
                    className={`mr-2 ${mentorMode ? "text-amber-400" : ""}`}
                  />
                  {mentorMode ? "Mentor mode on" : "Mentor mode off"}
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
