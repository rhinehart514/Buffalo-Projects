"use client";

import type { ReactNode } from "react";

import styles from "./Fold.module.css";

import { Collapsible } from "@/components/ui/Collapsible";
import { Icon } from "@/components/ui/Icon";
import { Tag } from "@/components/ui/Tag";

/**
 * One line for a part of the record a person reads only sometimes: a mark, its
 * name and a count, opening in place. Closed parts stay findable by the
 * browser's search (hidden until found). Something that waits on a person
 * opens by default, and its `badge` says so.
 */
export function Fold({
  id,
  title,
  icon,
  count,
  badge,
  aside,
  defaultOpen = false,
  children,
}: {
  id: string;
  title: string;
  /** The mark that leads the line. */
  icon?: ReactNode;
  count?: number;
  /** A short state beside the count, such as "Waits for you". */
  badge?: { readonly text: string; readonly tone: "warning" | "muted" };
  /** A control beside the line that isn't part of opening it. */
  aside?: ReactNode;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  return (
    <Collapsible.Root
      defaultOpen={defaultOpen}
      render={<section aria-labelledby={id} />}
      className={styles["fold"]}
    >
      <div className={styles["line"]}>
        <h2 id={id} className={styles["heading"]}>
          <Collapsible.Trigger className={styles["trigger"]}>
            <Icon name="chevronRight" size={14} className={styles["chevron"]} />
            {icon ? <span className={styles["icon"]}>{icon}</span> : null}
            <span className={styles["title"]}>{title}</span>
            {count ? (
              <Tag size="sm" tone="muted" className={styles["count"]}>
                {count}
              </Tag>
            ) : null}
            {badge ? (
              <Tag size="sm" tone={badge.tone}>
                {badge.text}
              </Tag>
            ) : null}
          </Collapsible.Trigger>
        </h2>
        {aside ? <span className={styles["aside"]}>{aside}</span> : null}
      </div>
      <Collapsible.Panel hiddenUntilFound className={styles["panel"]}>
        <div className={styles["body"]}>{children}</div>
      </Collapsible.Panel>
    </Collapsible.Root>
  );
}
