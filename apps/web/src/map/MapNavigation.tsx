"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type ReactNode } from "react";

import styles from "./MapNavigation.module.css";

import { Button } from "@/components/ui/Button";
import { Popover } from "@/components/ui/Popover";
import { Buildings, Users, UserRound, Settings, Compass } from "@/icons";
import { useAuthStore } from "@/stores/authStore";

const features = [
  {
    icon: Buildings,
    id: "spaces",
    title: "Spaces",
    description: "Join a cohort or run your own.",
    href: "/spaces",
  },
  {
    icon: Users,
    id: "organizations",
    title: "Organizations",
    description: "Discover who’s here and what they’re doing.",
    href: "/organizations",
  },
] as const;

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
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const [active, setActive] = useState<string | null>(null);
  const destinations = useRef(new Map<string, HTMLElement>());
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
      {[features[1], features[0]].map((feature) => {
        const Icon = feature.icon;
        return (
          <Popover.Root
            key={feature.id}
            open={active === feature.id}
            onOpenChange={(open) =>
              setActive((current) =>
                open ? feature.id : current === feature.id ? null : current,
              )
            }
          >
            <Popover.Trigger
              render={
                <Button
                  variant="ghost"
                  size="content"
                  className={styles["trigger"]}
                  aria-label={feature.title}
                />
              }
            >
              <Icon aria-hidden />
              <span>{feature.title}</span>
            </Popover.Trigger>
            <Popover.Content
              className={styles["panel"]}
              positionerClassName={styles["positioner"]}
              side="bottom"
              align="end"
              initialFocus={(openType) =>
                openType === "keyboard"
                  ? (destinations.current.get(feature.id) ?? true)
                  : false
              }
              sideOffset={8}
            >
              <Popover.Title className="sr-only">{feature.title}</Popover.Title>
              <Popover.Description className="sr-only">
                {feature.description}
              </Popover.Description>
              {feature.id === "spaces" ? (
                <>
                  <Button
                    ref={(element) => {
                      if (element) {
                        destinations.current.set(feature.id, element);
                      } else {
                        destinations.current.delete(feature.id);
                      }
                    }}
                    variant="ghost"
                    size="content"
                    className={styles["destination"]}
                    onClick={() => {
                      setActive(null);
                      onCohorts?.();
                    }}
                  >
                    <span>Cohorts</span>
                    <span className={styles["detail"]}>
                      Two cohorts at 469 Franklin
                    </span>
                  </Button>
                  <Link href="/spaces" className={styles["destination"]}>
                    <span>Spaces</span>
                    <span className={styles["detail"]}>Beta</span>
                  </Link>
                  <Link
                    href="/spaces/register"
                    className={styles["destination"]}
                  >
                    Register your space
                  </Link>
                </>
              ) : (
                <Link
                  href={feature.href}
                  ref={(element) => {
                    if (element) {
                      destinations.current.set(feature.id, element);
                    } else {
                      destinations.current.delete(feature.id);
                    }
                  }}
                  className={styles["destination"]}
                  aria-label={
                    feature.id === "organizations"
                      ? "Explore organizations"
                      : "Explore spaces"
                  }
                >
                  {feature.title}
                </Link>
              )}
            </Popover.Content>
          </Popover.Root>
        );
      })}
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
          <UserRound aria-hidden />
        </Popover.Trigger>
        <Popover.Content
          className={`${styles["panel"]} ${styles["accountPanel"]}`}
          positionerClassName={styles["positioner"]}
          side="bottom"
          align="end"
          sideOffset={12}
        >
          <Popover.Title className="sr-only">Your account</Popover.Title>
          <Link
            href="/manage/organizations"
            className={`${styles["destination"]} ${styles["accountDestination"]}`}
          >
            <Settings aria-hidden />
            <span>Your organizations</span>
          </Link>
          <Link
            href="/organizations/add"
            className={`${styles["destination"]} ${styles["accountDestination"]}`}
          >
            <span>Register your organization</span>
          </Link>
          <div className={styles["menuSeparator"]} />
          {user ? (
            <Link
              href="/app"
              className={`${styles["destination"]} ${styles["accountDestination"]}`}
            >
              <UserRound aria-hidden />
              <span>Home</span>
            </Link>
          ) : (
            <Button
              variant="ghost"
              size="content"
              className={`${styles["destination"]} ${styles["accountDestination"]}`}
              onClick={() =>
                router.push(
                  `/signin?redirect=${encodeURIComponent(window.location.pathname + window.location.search + window.location.hash)}`,
                )
              }
            >
              <UserRound aria-hidden />
              <span>Home</span>
            </Button>
          )}
        </Popover.Content>
      </Popover.Root>
    </nav>
  );
}
