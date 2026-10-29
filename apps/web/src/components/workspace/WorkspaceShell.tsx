"use client";

import { m, useReducedMotion } from "motion/react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useId, useState, type ReactNode } from "react";

import {
  RESOURCE_SECTIONS,
  WORKSPACE_LINKS,
  workspaceSection,
  type WorkspaceSection,
} from "./navigation";
import {
  OrganizationNavigationProvider,
  ORGANIZATION_SECTIONS,
  useOrganizationNavigation,
} from "./OrganizationNavigation";
import { useWorkspaceScroll } from "./useWorkspaceScroll";
import styles from "./WorkspaceShell.module.css";

import { BuffaloProjectsMark } from "@/components/public/BuffaloProjectsMark";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Popover } from "@/components/ui/Popover";
import {
  SidebarHeader,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
} from "@/components/ui/Sidebar";
import {
  Buildings,
  Home,
  FolderOpen,
  GridFour,
  LogOut,
  Map,
  MapPin,
  PanelRightOpen,
  Plus,
  Settings,
  UserRound,
  Users,
  X,
} from "@/icons";
import { useAuthStore } from "@/stores/authStore";

const icons = {
  profile: UserRound,
  projects: FolderOpen,
  grid: GridFour,
  work: Home,
  overview: Home,
  organization: Buildings,
  space: MapPin,
  cohort: Users,
  settings: Settings,
};

function SidebarContents({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const section = workspaceSection(pathname);
  const inManagement =
    pathname === "/manage" || pathname.startsWith("/manage/");
  const inOrganizations = section === "organization";
  const organizationNavigation = useOrganizationNavigation()?.navigation;
  const organization =
    inOrganizations &&
    organizationNavigation &&
    pathname ===
      `/manage/organizations/${encodeURIComponent(organizationNavigation.id)}`
      ? organizationNavigation
      : null;
  const [accountOpen, setAccountOpen] = useState(false);
  const navigate = () => {
    setAccountOpen(false);
    onNavigate?.();
  };
  const indicatorId = useId();
  const reduceMotion = useReducedMotion();
  const user = useAuthStore((state) => state.user);
  const signOut = useAuthStore((state) => state.signOut);
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState(false);

  function navLink(key: WorkspaceSection) {
    const item = WORKSPACE_LINKS[key];
    const Icon = icons[key];
    return (
      <Link
        href={item.href}
        prefetch={true}
        onMouseEnter={() => router.prefetch(item.href)}
        onFocus={() => router.prefetch(item.href)}
        className={styles["link"]}
        aria-current={
          section === key
            ? pathname === item.href
              ? "page"
              : "location"
            : undefined
        }
        onClick={navigate}
      >
        {section === key && key !== "settings" ? (
          <m.span
            aria-hidden
            className={styles["activeIndicator"]}
            layoutId={reduceMotion ? undefined : indicatorId}
            transition={{
              type: "spring",
              stiffness: 440,
              damping: 38,
              mass: 0.8,
            }}
          />
        ) : null}
        <Icon size={20} aria-hidden />
        <span className={styles["linkLabel"]}>{item.label}</span>
      </Link>
    );
  }

  return (
    <>
      <SidebarHeader>
        <Link
          href={inOrganizations ? "/manage/organizations" : "/app"}
          className={styles["brand"]}
          aria-label={
            inOrganizations
              ? "Buffalo Projects for organizations"
              : "Buffalo Projects home"
          }
          onClick={navigate}
        >
          <BuffaloProjectsMark className="size-7" />
          <span className={styles["brandText"]}>
            Buffalo Projects
            {inOrganizations && (
              <span className={styles["brandContext"]}>for organizations</span>
            )}
          </span>
        </Link>
      </SidebarHeader>
      <SidebarContent>
        <nav
          aria-label={inManagement ? "Management" : "Personal"}
          className={styles["navigation"]}
        >
          <SidebarGroup className={styles["group"]}>
            {organization ? (
              <>
                <p className={styles["groupLabel"]}>{organization.name}</p>
                {ORGANIZATION_SECTIONS.map((name) => (
                  <button
                    key={name}
                    type="button"
                    className={styles["link"]}
                    aria-current={
                      organization.section === name ? "page" : undefined
                    }
                    onClick={() => {
                      organization.onSelect(name);
                      navigate();
                    }}
                  >
                    <span>{name}</span>
                  </button>
                ))}
                <Link
                  href="/manage/organizations"
                  className={styles["link"]}
                  onClick={navigate}
                >
                  <Buildings size={20} aria-hidden />
                  <span>All organizations</span>
                </Link>
              </>
            ) : inManagement ? (
              <>
                {navLink("overview")}
                {RESOURCE_SECTIONS.map((type) => (
                  <div key={type}>{navLink(type)}</div>
                ))}
              </>
            ) : (
              <>
                {navLink("work")}
                {navLink("projects")}
                {navLink("grid")}
                {navLink("profile")}
                {navLink("settings")}
                <Link href="/" className={styles["link"]} onClick={navigate}>
                  <Map size={20} aria-hidden />
                  <span>Explore Buffalo</span>
                </Link>
              </>
            )}
          </SidebarGroup>
        </nav>
      </SidebarContent>
      <SidebarFooter className={styles["footer"]}>
        {inManagement && (
          <nav aria-label="Personal workspace">
            {navLink("work")}
            <Link href="/" className={styles["link"]} onClick={navigate}>
              <Map size={20} aria-hidden />
              <span>Explore Buffalo</span>
            </Link>
          </nav>
        )}
        <Popover.Root open={accountOpen} onOpenChange={setAccountOpen}>
          <Popover.Trigger
            className={styles["account"]}
            aria-label="Account menu"
          >
            <span className={styles["avatar"]} aria-hidden>
              {(user?.displayName || user?.email || "You")
                .slice(0, 1)
                .toUpperCase()}
            </span>
            <span className={styles["identity"]}>
              {user?.displayName || "Your account"}
            </span>
            <Settings size={20} aria-hidden />
          </Popover.Trigger>
          <Popover.Content
            side="top"
            align="start"
            className={styles["accountMenu"]}
            positionerClassName={styles["accountLayer"]}
          >
            <Popover.Title className={styles["accountTitle"]}>
              Your account
            </Popover.Title>
            <Popover.Description className={styles["accountEmail"]}>
              {user?.email}
            </Popover.Description>
            {navLink("profile")}
            {navLink("settings")}
            <div className={styles["menuGroup"]}>
              <Link
                href="/manage/organizations"
                className={styles["link"]}
                onClick={navigate}
              >
                <Buildings size={20} aria-hidden />
                <span>Your organizations</span>
              </Link>
              <Link
                href="/organizations/add"
                className={styles["link"]}
                onClick={navigate}
              >
                <Plus size={20} aria-hidden />
                <span>Register your organization</span>
              </Link>
            </div>
            <Button
              variant="ghost"
              className={styles["signOut"]}
              disabled={signingOut}
              onClick={() => {
                setSigningOut(true);
                setSignOutError(false);
                void signOut()
                  .then(() => router.replace("/"))
                  .catch(() => {
                    setSigningOut(false);
                    setSignOutError(true);
                  });
              }}
            >
              <LogOut size={20} aria-hidden />
              {signingOut ? "Signing out…" : "Sign out"}
            </Button>
            {signOutError ? (
              <p role="alert" className={styles["note"]}>
                Couldn’t sign out. Try again.
              </p>
            ) : null}
          </Popover.Content>
        </Popover.Root>
      </SidebarFooter>
    </>
  );
}

export function WorkspaceShell({ children }: { children: ReactNode }) {
  return (
    <OrganizationNavigationProvider>
      <WorkspaceFrame>{children}</WorkspaceFrame>
    </OrganizationNavigationProvider>
  );
}

function WorkspaceFrame({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const section = workspaceSection(pathname);
  const [open, setOpen] = useState(false);
  useWorkspaceScroll(pathname);
  useEffect(() => {
    setOpen(false);
  }, [pathname]);
  useEffect(() => {
    const media = window.matchMedia(
      "(min-width: 1024px) and (min-height: 640px)",
    );
    const closeOnDesktop = () => {
      if (media.matches) {
        setOpen(false);
      }
    };
    media.addEventListener("change", closeOnDesktop);
    return () => media.removeEventListener("change", closeOnDesktop);
  }, []);

  return (
    <div className={styles["shell"]} data-workspace-shell>
      <a href="#main-content" className={styles["skip"]}>
        Skip to content
      </a>
      <aside className={styles["sidebar"]} aria-label="Workspace sidebar">
        <SidebarContents />
      </aside>
      <div className={styles["body"]}>
        <header className={styles["mobileHeader"]}>
          <Dialog.Root open={open} onOpenChange={setOpen}>
            <Dialog.Trigger
              render={
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Open navigation"
                />
              }
            >
              <PanelRightOpen size={24} aria-hidden />
            </Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Backdrop className={styles["backdrop"]} />
              <Dialog.Popup
                className={`bp-system ${styles["drawer"]}`}
                data-material="workspace"
              >
                <Dialog.Title className="sr-only">
                  Workspace navigation
                </Dialog.Title>
                <Dialog.Description className="sr-only">
                  Your profile, work, and the organizations, spaces, and cohorts
                  you can access.
                </Dialog.Description>
                <Dialog.Close
                  render={
                    <Button
                      variant="ghost"
                      size="icon"
                      className={styles["close"]}
                      aria-label="Close navigation"
                    />
                  }
                >
                  <X size={20} aria-hidden />
                </Dialog.Close>
                <SidebarContents onNavigate={() => setOpen(false)} />
              </Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
          <span>
            {section ? WORKSPACE_LINKS[section].label : "Buffalo Projects"}
          </span>
          <Link href="/" aria-label="Explore Buffalo">
            <BuffaloProjectsMark className="size-7" />
          </Link>
        </header>
        <main id="main-content" tabIndex={-1} className={styles["main"]}>
          {children}
        </main>
      </div>
    </div>
  );
}
