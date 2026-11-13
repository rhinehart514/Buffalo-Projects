"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { Link } from "next-view-transitions";
import { useState, type ReactElement, type ReactNode } from "react";
import { toast } from "sonner";

import { CohortTicket } from "./cohort/CohortTicket";
import styles from "./YouMenu.module.css";

import { Button } from "@/components/ui/Button";
import { Popover } from "@/components/ui/Popover";
import { WORKSPACE_LINKS } from "@/components/workspace/navigation";
import { Home, Plus, Settings, Users } from "@/icons";
import type { User } from "@/services/firebaseAuth";
import { useAuthStore } from "@/stores/authStore";

const PLACES = [
  { href: WORKSPACE_LINKS.work.href, label: "Home", icon: Home },
  {
    href: "/organizations",
    label: "Organizations & spaces",
    icon: Users,
    tag: "Early access",
  },
  { href: "/organizations/add", label: "Register an organization", icon: Plus },
] as const;

/**
 * The You menu, shared by the site nav and the map: who you are, your
 * Tuesday, and where you go. Each nav supplies its own trigger.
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
        {user ? <Identity user={user} onNavigate={close} /> : <SignIn />}
        <CohortTicket onNavigate={close} />
        <nav aria-label="Your places" className={styles["places"]}>
          {PLACES.map(({ href, label, icon: Icon, ...place }) => (
            <Link key={href} href={href} onClick={close}>
              <Icon size={16} aria-hidden />
              <span>{label}</span>
              {"tag" in place ? <small>{place.tag}</small> : null}
            </Link>
          ))}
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
  const initials = name
    .split(/[\s@.]+/u)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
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
            {initials}
          </span>
        )}
        <span className={styles["name"]}>
          <strong>{name}</strong>
          {user.displayName && user.email ? <small>{user.email}</small> : null}
        </span>
      </Link>
      <Link
        href={`${WORKSPACE_LINKS.settings.href}#account`}
        onClick={onNavigate}
        className={styles["settings"]}
        aria-label="Account settings"
      >
        <Settings size={16} aria-hidden />
      </Link>
    </div>
  );
}

function SignIn() {
  const router = useRouter();
  return (
    <div className={styles["identity"]}>
      <span className={styles["name"]}>
        <strong>Your Buffalo Projects</strong>
        <small>Save jobs, events, and your work.</small>
      </span>
      <Button
        variant="outline"
        size="sm"
        onClick={() =>
          router.push(
            `/signin?redirect=${encodeURIComponent(window.location.pathname + window.location.search + window.location.hash)}`,
          )
        }
      >
        Sign in
      </Button>
    </div>
  );
}

function Footer({ onNavigate }: { onNavigate: () => void }) {
  const signOut = useAuthStore((state) => state.signOut);
  const [signingOut, setSigningOut] = useState(false);
  return (
    <footer className={styles["footer"]}>
      <Link
        href={`${WORKSPACE_LINKS.settings.href}#account`}
        onClick={onNavigate}
      >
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
            .catch(() => toast.error("Could not sign out. Please try again."))
            .finally(() => setSigningOut(false));
        }}
      >
        {signingOut ? "Signing out…" : "Sign out"}
      </Button>
    </footer>
  );
}
