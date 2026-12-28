"use client";

import { Suspense, useEffect, useState, type Ref } from "react";

import styles from "./AskBar.module.css";
import { openCommandMenu } from "./CommandMenu";
import type { SiteSearch } from "./publicNavigation";
import { PublicShellSearch } from "./PublicShellSearch";

import { Button } from "@/components/ui/Button";
import { Key } from "@/components/ui/Key";
import { RocketMark } from "@/icons";
import { cn } from "@/lib/utils";

/**
 * The one box at the foot of every page, in place of a menu. On a list it
 * searches that list where it stands; anywhere else it takes whatever
 * somebody wants to say. The rocket opens everything there is to go to.
 * Home's working screens bring their own box, so this one steps aside.
 */
export function AskBar({
  search,
  pathname,
  ref,
}: {
  pathname: string;
  /** The list on screen, when this page is one. */
  search: SiteSearch | null;
  ref?: Ref<HTMLInputElement>;
}) {
  const [aside, setAside] = useState(false);
  useEffect(() => {
    // Home asks its own question first: two boxes never ask at once.
    const own = document.querySelector("[data-asks]");
    if (!own) {
      return undefined;
    }
    const watch = new IntersectionObserver(([entry]) =>
      setAside(Boolean(entry?.isIntersecting)),
    );
    watch.observe(own);
    return () => {
      watch.disconnect();
      setAside(false);
    };
  }, [pathname]);
  return (
    <div
      className={cn(styles["bar"], "print:hidden")}
      data-ask-bar
      data-aside={aside || undefined}
      inert={aside}
    >
      <div className={styles["box"]}>
        <Button
          variant="ghost"
          size="content"
          className={styles["all"]}
          aria-label="Everything here"
          aria-haspopup="dialog"
          onClick={openCommandMenu}
        >
          <RocketMark s={24} />
        </Button>
        {search ? (
          <Suspense fallback={null}>
            <PublicShellSearch ref={ref} search={search} placement="dock" />
          </Suspense>
        ) : (
          <Button
            variant="ghost"
            size="content"
            className={styles["say"]}
            aria-haspopup="dialog"
            onClick={openCommandMenu}
          >
            <span>What do you want to do?</span>
            <span className={styles["key"]} aria-hidden>
              <Key>⌘K</Key>
            </span>
          </Button>
        )}
      </div>
    </div>
  );
}
