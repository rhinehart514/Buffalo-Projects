"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";

import styles from "./MapNavigation.module.css";

import { FirstSpacePopover } from "@/components/public/FirstSpacePopover";
import { Button } from "@/components/ui/Button";
import { Popover } from "@/components/ui/Popover";
import { UserRound, Compass } from "@/icons";
import { useAuthStore } from "@/stores/authStore";

/** Discovery menus and personal destinations stay reachable above the map. */
export function MapNavigation({
  onIntroduction,
  onCohorts,
  savedAction,
}: {
  onIntroduction?: () => void;
  onCohorts?: () => void;
  savedAction?: ReactNode;
}) {
  const user = useAuthStore((state) => state.user);
  const signOut = useAuthStore((state) => state.signOut);
  const [signingOut, setSigningOut] = useState(false);
  const [failedAvatar, setFailedAvatar] = useState<string | null>(null);
  const [active, setActive] = useState<string | null>(null);
  return (
    <nav className={styles["menu"]} aria-label="Explore Buffalo Projects">
      {onIntroduction ? (
        <Button
          variant="ghost"
          size="content"
          className={`${styles["trigger"]} ${styles["releaseTrigger"]}`}
          aria-label="What’s new"
          onClick={() => {
            setActive(null);
            onIntroduction();
          }}
        >
          <Compass aria-hidden />
          <span>What’s new</span>
        </Button>
      ) : null}
      <FirstSpacePopover
        open={active === "space"}
        onOpenChange={(open) => setActive(open ? "space" : null)}
        triggerClassName={styles["trigger"]}
        onCohorts={onCohorts}
      />
      <span className={styles["divider"]} aria-hidden />
      {savedAction}
      <Popover.Root
        open={active === "account"}
        onOpenChange={(open) => setActive(open ? "account" : null)}
      >
        <Popover.Trigger
          render={
            <Button
              variant="ghost"
              size="content"
              className={`${styles["trigger"]} ${styles["profileTrigger"]}`}
              aria-label="Your account"
            />
          }
        >
          {user?.photoURL && failedAvatar !== user.photoURL ? (
            <Image
              src={user.photoURL}
              alt=""
              width={32}
              height={32}
              unoptimized
              className={styles["avatar"]}
              onError={() => setFailedAvatar(user.photoURL ?? null)}
            />
          ) : (
            <UserRound aria-hidden />
          )}
        </Popover.Trigger>
        <Popover.Content
          className={`${styles["panel"]} ${styles["accountPanel"]}`}
          positionerClassName={styles["positioner"]}
          side="bottom"
          align="end"
          sideOffset={12}
        >
          <Popover.Title className="sr-only">Your account</Popover.Title>
          {user && (
            <Link
              href="/app"
              onClick={() => setActive(null)}
              className={`${styles["destination"]} ${styles["accountDestination"]}`}
            >
              Home
            </Link>
          )}
          <Link
            href={user ? "/app/profile" : "/join?redirect=%2Fapp%2Fprofile"}
            className={`${styles["destination"]} ${styles["accountDestination"]}`}
            onClick={() => setActive(null)}
          >
            <UserRound aria-hidden />
            <span>{user ? "Your profile" : "Create a profile"}</span>
          </Link>
          {user && (
            <Button
              variant="ghost"
              size="content"
              disabled={signingOut}
              className={`${styles["destination"]} ${styles["accountDestination"]}`}
              onClick={() => {
                setSigningOut(true);
                void signOut()
                  .then(() => setActive(null))
                  .catch(() =>
                    toast.error("Could not sign out. Please try again."),
                  )
                  .finally(() => setSigningOut(false));
              }}
            >
              {signingOut ? "Signing out…" : "Sign out"}
            </Button>
          )}
        </Popover.Content>
      </Popover.Root>
    </nav>
  );
}
