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
  IconUser,
  IconChevronUp,
  IconExternalLink,
  IconActivity,
  IconTool,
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
import { Switch } from "@/components/ui/switch";
import { useAuthStore } from "@/stores/authStore";

interface NavItem {
  title: string;
  href: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  icon: ComponentType<any>;
  match: string;
  exactMatch?: boolean;
  badge?: string;
}

function getNavItems(builderHandle: string | null): NavItem[] {
  return [
    {
      title: "My Project Page",
      href: builderHandle ? `/b/${builderHandle}` : "/dashboard",
      icon: IconExternalLink,
      match: builderHandle ? `/b/${builderHandle}` : "__never__",
    },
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
      title: "Activity",
      href: "/dashboard/log",
      icon: IconActivity,
      match: "/dashboard/log",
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
      badge: "Soon",
    },
    {
      title: "Tools",
      href: "/dashboard/tools",
      icon: IconTool,
      match: "/dashboard/tools",
    },
  ];
}

export function AppSidebar() {
  const pathname = usePathname();
  const { user, signOut, mentorMode, setMentorMode, builderHandle } =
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

  const toggleMentorMode = useCallback(() => {
    const next = !mentorMode;
    setMentorMode(next);
    toast.success(next ? "Mentor mode on" : "Mentor mode off");
  }, [mentorMode, setMentorMode]);

  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(href + "/");

  const navItems = getNavItems(builderHandle);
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

      {/* ── Main nav ── */}
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {navItems.map((item) => {
                const active = item.exactMatch
                  ? pathname === item.href
                  : isActive(item.match);
                const isExternal =
                  item.title === "My Project Page" && builderHandle;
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
                        {...(isExternal
                          ? { target: "_blank", rel: "noopener noreferrer" }
                          : {})}
                      >
                        <item.icon size={18} stroke={1.5} />
                        <span className="flex items-center gap-1.5">
                          {item.title}
                          {item.badge && (
                            <span className="rounded-full bg-primary/15 px-1.5 py-0.5 text-[9px] font-medium text-primary leading-none">
                              {item.badge}
                            </span>
                          )}
                        </span>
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
                  <Link href="/dashboard/pod" onClick={closeMobileOnNav}>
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

                <div
                  className="flex items-center justify-between px-2 py-1.5 cursor-pointer rounded-sm hover:bg-accent"
                  onClick={(e) => {
                    e.preventDefault();
                    toggleMentorMode();
                  }}
                >
                  <div className="flex items-center gap-2">
                    <IconHeart
                      size={14}
                      stroke={1.5}
                      className={
                        mentorMode ? "text-amber-400" : "text-muted-foreground"
                      }
                    />
                    <span className="text-sm">Mentor mode</span>
                  </div>
                  <Switch
                    checked={mentorMode}
                    onCheckedChange={(checked) => {
                      setMentorMode(checked);
                      toast.success(
                        checked ? "Mentor mode on" : "Mentor mode off",
                      );
                    }}
                    onClick={(e) => e.stopPropagation()}
                    className="scale-75 origin-right data-[state=checked]:bg-amber-500/70 data-[state=checked]:border-amber-500/80"
                  />
                </div>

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
