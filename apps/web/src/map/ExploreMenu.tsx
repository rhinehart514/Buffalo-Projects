"use client";

import Link from "next/link";

import styles from "./ExploreMenu.module.css";

import { Button } from "@/components/ui/Button";
import { Popover } from "@/components/ui/Popover";
import { ChevronDown, Compass, Info } from "@/icons";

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
            <header className={styles["introduction"]}>
              <Popover.Title className={styles["title"]}>
                Explore Buffalo Projects
              </Popover.Title>
              <Popover.Description className={styles["description"]}>
                Useful technology for finding what you need and moving real work
                forward in Buffalo.
              </Popover.Description>
            </header>

            <ul className={styles["destinations"]}>
              <li>
                <Link href="/open-cohort" className={styles["destination"]}>
                  <span className={styles["destinationHeading"]}>
                    <strong>Working room</strong>
                    <small>Planned · free</small>
                  </span>
                  <span>A possible evening at 469 Franklin.</span>
                </Link>
              </li>
              <li>
                <Link href="/spaces" className={styles["destination"]}>
                  <strong>Spaces</strong>
                  <span>Technology planned for real places.</span>
                </Link>
              </li>
              <li>
                <Link href="/about" className={styles["destination"]}>
                  <strong>About Buffalo Projects</strong>
                  <span>What we are building toward.</span>
                </Link>
              </li>
            </ul>

            <Link
              href="/methodology/jobs-and-events"
              className={styles["methodology"]}
            >
              <Info aria-hidden />
              How Jobs and Events are sourced
            </Link>
          </nav>
        </Popover.Content>
      </Popover.Root>
    </div>
  );
}
