"use client";

import Image from "next/image";
import { useState, type ReactNode } from "react";

import styles from "./MapNavigation.module.css";

import { NextNightChip } from "@/components/public/cohort/NextNightChip";
import { FirstSpacePopover } from "@/components/public/FirstSpacePopover";
import { YouMenu } from "@/components/public/YouMenu";
import { Button } from "@/components/ui/Button";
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
  const [failedAvatar, setFailedAvatar] = useState<string | null>(null);
  const [active, setActive] = useState<string | null>(null);
  return (
    <nav className={styles["menu"]} aria-label="Explore Buffalo Projects">
      <NextNightChip
        size="map"
        open={active === "night"}
        onOpenChange={(open) => setActive(open ? "night" : null)}
      />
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
      <YouMenu
        open={active === "account"}
        onOpenChange={(open) => setActive(open ? "account" : null)}
        trigger={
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
      </YouMenu>
    </nav>
  );
}
