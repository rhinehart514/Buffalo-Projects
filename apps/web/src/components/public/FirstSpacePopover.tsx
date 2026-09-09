"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";

import styles from "./FirstSpacePopover.module.css";

import { Button } from "@/components/ui/Button";
import { Popover } from "@/components/ui/Popover";
import { Buildings, ArrowUpRight } from "@/icons";

export function FirstSpacePopover({
  open,
  onOpenChange,
  triggerClassName,
  onCohorts,
  showIcon = true,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  triggerClassName?: string;
  onCohorts?: () => void;
  showIcon?: boolean;
}) {
  const frameRef = useRef<HTMLIFrameElement>(null);
  useEffect(() => {
    if (!open) {
      return;
    }
    const dismissFromModel = (event: MessageEvent) => {
      if (
        event.origin === window.location.origin &&
        event.source === frameRef.current?.contentWindow &&
        event.data === "franklin:escape"
      ) {
        onOpenChange(false);
      }
    };
    window.addEventListener("message", dismissFromModel);
    return () => window.removeEventListener("message", dismissFromModel);
  }, [open, onOpenChange]);

  return (
    <Popover.Root open={open} onOpenChange={onOpenChange}>
      <Popover.Trigger
        openOnHover
        delay={160}
        closeDelay={240}
        render={
          <Button variant="ghost" size="content" className={triggerClassName} />
        }
      >
        {showIcon && <Buildings aria-hidden />}
        <span>Our first space</span>
      </Popover.Trigger>
      <Popover.Content
        className={styles["panel"]}
        positionerClassName={styles["positioner"]}
        align="end"
        side="bottom"
        sideOffset={12}
        collisionPadding={16}
        initialFocus={false}
      >
        <div className={styles["model"]}>
          {open && (
            <iframe
              ref={frameRef}
              src="/embed/469-franklin?embed=1"
              title="Rotating exterior model of 469 Franklin"
            />
          )}
        </div>
        <div className={styles["copy"]}>
          <p className={styles["eyebrow"]}>Spaces · Starting in Allentown</p>
          <Popover.Title className={styles["title"]}>
            469 Franklin
          </Popover.Title>
          <Popover.Description className={styles["description"]}>
            More places to meet. More people to build with.
          </Popover.Description>
          <p className={styles["plan"]}>
            Our goal is to make Spaces and Cohorts accessible to everyone, so
            more people can meet, work together, and build lasting connections.
          </p>
          <p className={styles["plan"]}>
            We’re starting at 469 Franklin with two in-person cohorts: startup
            people and business leaders.
          </p>
          <p className={styles["plan"]}>
            Longer term, we want AI to help turn the ideas and work from each
            gathering into new projects, collaborations, and opportunities
            across Buffalo.
          </p>
          <div className={styles["actions"]}>
            {onCohorts ? (
              <Button
                variant="ghost"
                size="content"
                className={styles["primary"]}
                onClick={() => {
                  onOpenChange(false);
                  onCohorts();
                }}
              >
                Explore the cohorts <ArrowUpRight size={16} aria-hidden />
              </Button>
            ) : (
              <Link
                className={styles["primary"]}
                href="/?cohorts=1"
                onClick={() => onOpenChange(false)}
              >
                Explore the cohorts <ArrowUpRight size={16} aria-hidden />
              </Link>
            )}
            <Link
              className={styles["secondary"]}
              href="/spaces/register"
              onClick={() => onOpenChange(false)}
            >
              Register your space
            </Link>
          </div>
        </div>
      </Popover.Content>
    </Popover.Root>
  );
}
