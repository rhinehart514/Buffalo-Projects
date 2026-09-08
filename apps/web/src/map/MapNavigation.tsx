"use client";

import { AnimatePresence, m, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useState } from "react";

import styles from "./MapNavigation.module.css";

import { Button } from "@/components/ui/Button";
import { Popover } from "@/components/ui/Popover";
import { Buildings, Users, UserRound, Settings, Compass } from "@/icons";

const features = [
  {
    icon: Buildings,
    id: "spaces",
    title: "Spaces",
    description: "Find places to make, learn, and work.",
    href: "/spaces",
  },
  {
    icon: Users,
    id: "organizations",
    title: "Organizations",
    description: "Discover who’s here and what they’re doing.",
    href: "/organizations",
  },
  {
    icon: UserRound,
    id: "profile",
    title: "Your profile",
    description: "Introduce yourself through what you do.",
    href: "/app/profile",
  },
  {
    icon: Settings,
    id: "manage",
    title: "Your organization",
    description: "Make what you offer easier to discover.",
    href: "/manage",
  },
] as const;

const offerSpaceHref = `mailto:hi@buffaloprojects.com?subject=${encodeURIComponent("Offer a Space in Buffalo")}&body=${encodeURIComponent("Space name:\nAddress:\nYour name and operator role:\nWhat people could do here:\nWebsite (if available):\n")}`;

/** Each dock item opens its own destinations without leaving the map. */
export function MapNavigation({
  onIntroduction,
}: {
  onIntroduction?: () => void;
}) {
  const reduce = useReducedMotion();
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
      {[features[1], features[0], features[3], features[2]].map((feature) => {
        const Icon = feature.icon;
        return (
          <Popover.Root
            morph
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
              <AnimatePresence initial={false}>
                {active === feature.id ? (
                  <m.span
                    className={styles["activeLabel"]}
                    initial={{ width: 0, opacity: 0 }}
                    animate={{ width: "auto", opacity: 1 }}
                    exit={{ width: 0, opacity: 0 }}
                    transition={
                      reduce
                        ? { duration: 0 }
                        : { type: "spring", stiffness: 420, damping: 34 }
                    }
                    aria-hidden="true"
                  >
                    <span>{feature.title}</span>
                  </m.span>
                ) : null}
              </AnimatePresence>
            </Popover.Trigger>
            <Popover.Content
              className={styles["panel"]}
              positionerClassName={styles["positioner"]}
              side="bottom"
              align="end"
              initialFocus={(openType) => openType === "keyboard"}
              sideOffset={8}
            >
              <Popover.Title className="sr-only">{feature.title}</Popover.Title>
              <Popover.Description className="sr-only">
                {feature.description}
              </Popover.Description>
              {feature.id === "spaces" ? (
                <>
                  <Link
                    href="/spaces/469-franklin"
                    className={styles["destination"]}
                  >
                    <span>469 Franklin</span>
                    <span className={styles["detail"]}>
                      Initial flagship · planning
                    </span>
                  </Link>
                  <Link href="/spaces" className={styles["destination"]}>
                    All Spaces
                  </Link>
                  <a
                    href={offerSpaceHref}
                    className={styles["destination"]}
                    aria-label="Bring more Spaces to Buffalo — offer a space you operate by email"
                  >
                    <span>Offer a Space</span>
                    <span className={styles["detail"]}>Email us</span>
                  </a>
                </>
              ) : (
                <Link
                  href={feature.href}
                  className={styles["destination"]}
                  aria-label={
                    feature.id === "organizations"
                      ? "Explore organizations"
                      : feature.id === "profile"
                        ? "Open your profile"
                        : "Manage your organization or Space"
                  }
                >
                  {feature.title}
                </Link>
              )}
            </Popover.Content>
          </Popover.Root>
        );
      })}
    </nav>
  );
}
