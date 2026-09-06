"use client";

import Link from "next/link";

import styles from "./ExploreMenu.module.css";

import { Button } from "@/components/ui/Button";
import { Popover } from "@/components/ui/Popover";
import { ArrowRight, Buildings, ChevronDown, Compass, Users } from "@/icons";

/** Product-owned navigation from the Map into the rest of Buffalo Projects. */
export function ExploreMenu() {
  return (
    <div className={styles["menu"]}>
      <Popover.Root>
        <Popover.Trigger
          render={
            <Button
              variant="ghost"
              size="content"
              className={styles["trigger"]}
              aria-label="Explore Buffalo Projects"
            />
          }
        >
          <Compass aria-hidden />
          <span>Explore</span>
          <ChevronDown aria-hidden className={styles["caret"]} />
        </Popover.Trigger>

        <Popover.Content
          className={styles["panel"]}
          initialFocus={(openType) => openType === "keyboard"}
          positionerClassName={styles["positioner"]}
          side="bottom"
          align="end"
          sideOffset={9}
        >
          <nav
            aria-label="Explore Buffalo Projects"
            className={styles["navigation"]}
          >
            <Popover.Title className="sr-only">
              Explore Buffalo Projects
            </Popover.Title>
            <Popover.Description className="sr-only">
              Spaces, organizations, and your personal profile.
            </Popover.Description>
            {/* Adapted from shadcnui-blocks/navigation-menu-06 on 21st.dev. */}
            <ul className={styles["destinations"]}>
              <li>
                <Link href="/spaces" className={styles["destination"]}>
                  <span className={styles["destinationHeading"]}>
                    <span className={styles["label"]}>
                      <Buildings aria-hidden />
                      Spaces
                    </span>{" "}
                    <ArrowRight aria-hidden />
                  </span>
                  <span className={styles["description"]}>
                    Find places to make, learn, and work.
                  </span>
                </Link>
              </li>
              <li>
                <Link href="/organizations" className={styles["destination"]}>
                  <span className={styles["destinationHeading"]}>
                    <span className={styles["label"]}>
                      <Users aria-hidden />
                      Organizations
                    </span>{" "}
                    <ArrowRight aria-hidden />
                  </span>
                  <span className={styles["description"]}>
                    Explore the organizations behind local activity.
                  </span>
                </Link>
              </li>
            </ul>
            <Link href="/app/profile" className={styles["manageLink"]}>
              Your profile
              <ArrowRight aria-hidden />
            </Link>
            <Link href="/manage" className={styles["manageLink"]}>
              Manage your organization or Space
              <ArrowRight aria-hidden />
            </Link>
          </nav>
        </Popover.Content>
      </Popover.Root>
    </div>
  );
}
