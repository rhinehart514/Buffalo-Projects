"use client";

import Image from "next/image";
import { useEffect, useState, type ReactElement, type ReactNode } from "react";

import { CohortTicket } from "./cohort/CohortTicket";
import styles from "./YouMenu.module.css";

import { Link } from "@/components/common/Link";
import { say } from "@/components/patterns/Say/say";
import { Button } from "@/components/ui/Button";
import { initials } from "@/components/ui/initials";
import { Popover } from "@/components/ui/Popover";
import { EmailDoorField } from "@/emailDoor/EmailDoorField";
import {
  BookmarkSimple,
  Home,
  Plus,
  Settings,
  UserRound,
  Users,
} from "@/icons";
import type { User } from "@/services/firebaseAuth";
import { useAuthStore } from "@/stores/authStore";

const WORK_HREF = "/app";
const SETTINGS_HREF = "/app/settings";

// Signed out there is no Home to go to, so the menu is the door, what you
// saved and the two organization doors; signed in it adds Home.
const ORGANIZATION_PLACES = [
  { href: "/?saved=1", label: "Saved", icon: BookmarkSimple },
  { href: "/organizations", label: "Organizations", icon: Users },
  { href: "/organizations/add", label: "Register an organization", icon: Plus },
] as const;
const SIGNED_IN_PLACES = [
  { href: WORK_HREF, label: "Home", icon: Home },
  ...ORGANIZATION_PLACES,
] as const;

/**
 * What the nav button shows: your picture once you're in, a plain "Sign in"
 * until then, in the one site bar on every public page.
 * Starts auth once the page is idle, so landing pages stay light.
 */
export function YouTrigger({ avatarSize = 32 }: { avatarSize?: number }) {
  const user = useAuthStore((state) => state.user);
  const initialized = useAuthStore((state) => state.initialized);
  const initialize = useAuthStore((state) => state.initialize);
  const [failedAvatar, setFailedAvatar] = useState<string | null>(null);
  useEffect(() => {
    if (initialized) {
      return;
    }
    const start = () => void initialize();
    if (typeof window.requestIdleCallback === "function") {
      const id = window.requestIdleCallback(start, { timeout: 2500 });
      return () => window.cancelIdleCallback(id);
    }
    const id = window.setTimeout(start, 1200);
    return () => window.clearTimeout(id);
  }, [initialized, initialize]);
  if (user?.photoURL && failedAvatar !== user.photoURL) {
    return (
      <Image
        src={user.photoURL}
        alt=""
        width={avatarSize}
        height={avatarSize}
        unoptimized
        className={styles["triggerAvatar"]}
        onError={() => setFailedAvatar(user.photoURL ?? null)}
      />
    );
  }
  // "Sign in" holds its room while auth starts (seconds on a slow phone), so
  // the bar never widens under a pointer when it resolves to signed out.
  return (
    <>
      <UserRound aria-hidden />
      {user ? null : (
        <span className={initialized ? undefined : styles["triggerPending"]}>
          Sign in
        </span>
      )}
    </>
  );
}

/**
 * The You menu in the site bar: who you are, your Tuesday, and where you go.
 * The bar supplies the trigger.
 */
export function YouMenu({
  open,
  onOpenChange,
  trigger,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The nav's button, rendered by the popover trigger. */
  trigger: ReactElement;
  children: ReactNode;
}) {
  const user = useAuthStore((state) => state.user);
  const close = () => onOpenChange(false);
  return (
    <Popover.Root open={open} onOpenChange={onOpenChange}>
      <Popover.Trigger render={trigger}>{children}</Popover.Trigger>
      <Popover.Content
        align="end"
        sideOffset={12}
        className={styles["panel"]}
        positionerClassName={styles["positioner"]}
      >
        <Popover.Title className="sr-only">Your Buffalo Projects</Popover.Title>
        {user ? <Identity user={user} onNavigate={close} /> : <Door />}
        {/* Signed in, your own Tuesday ticket; signed out the door is the
            one thing this menu asks for. */}
        {user ? <CohortTicket onNavigate={close} /> : null}
        <nav aria-label="Your places" className={styles["places"]}>
          {(user ? SIGNED_IN_PLACES : ORGANIZATION_PLACES).map(
            ({ href, label, icon: Icon }) => (
              <Link key={href} href={href} onClick={close}>
                <Icon size={16} aria-hidden />
                <span>{label}</span>
              </Link>
            ),
          )}
        </nav>
        {user ? <Footer onNavigate={close} /> : null}
      </Popover.Content>
    </Popover.Root>
  );
}

function Identity({
  user,
  onNavigate,
}: {
  user: User;
  onNavigate: () => void;
}) {
  const [failedAvatar, setFailedAvatar] = useState<string | null>(null);
  const name = user.displayName?.trim() || user.email || "Your account";
  const letters = initials(name.replace(/[@.]+/gu, " "));
  return (
    <div className={styles["identity"]}>
      <Link
        href="/app/settings#account"
        onClick={onNavigate}
        className={styles["who"]}
      >
        {user.photoURL && failedAvatar !== user.photoURL ? (
          <Image
            src={user.photoURL}
            alt=""
            width={36}
            height={36}
            unoptimized
            className={styles["avatar"]}
            onError={() => setFailedAvatar(user.photoURL)}
          />
        ) : (
          <span className={styles["avatar"]} aria-hidden>
            {letters}
          </span>
        )}
        <span className={styles["name"]}>
          <strong>{name}</strong>
          {user.displayName && user.email ? <small>{user.email}</small> : null}
        </span>
      </Link>
      <Link
        href={`${SETTINGS_HREF}#account`}
        onClick={onNavigate}
        className={styles["settings"]}
        aria-label="Account settings"
      >
        <Settings size={16} aria-hidden />
      </Link>
    </div>
  );
}

function Door() {
  // The menu mounts when it opens, so the page is already settled here.
  const [returnTo] = useState(() =>
    typeof window === "undefined"
      ? "/"
      : window.location.pathname +
        window.location.search +
        window.location.hash,
  );
  return (
    <div className={styles["door"]}>
      <p className={styles["doorTitle"]}>Keep what you find</p>
      <p className={styles["doorLine"]}>
        Save jobs and events, hear back on what you ask, and get told when
        something new opens.
      </p>
      <EmailDoorField
        returnTo={returnTo}
        actionLabel="Continue with email"
        className={styles["doorField"]}
      />
    </div>
  );
}

function Footer({ onNavigate }: { onNavigate: () => void }) {
  const signOut = useAuthStore((state) => state.signOut);
  const [signingOut, setSigningOut] = useState(false);
  return (
    <footer className={styles["footer"]}>
      <Link href={`${SETTINGS_HREF}#account`} onClick={onNavigate}>
        Account settings
      </Link>
      <Button
        variant="link"
        size="content"
        type="button"
        disabled={signingOut}
        onClick={() => {
          setSigningOut(true);
          void signOut()
            .then(onNavigate)
            .catch(() =>
              say({
                look: "toast",
                tone: "failed",
                text: "Could not sign out. Please try again.",
                irreversible: true,
              }),
            )
            .finally(() => setSigningOut(false));
        }}
      >
        {signingOut ? "Signing out…" : "Sign out"}
      </Button>
    </footer>
  );
}
