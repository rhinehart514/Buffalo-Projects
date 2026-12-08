"use client";

import type { ReactNode } from "react";

import styles from "./PublicDetail.module.css";

import { Collapsible } from "@/components/ui/Collapsible";
import { ChevronRight } from "@/icons";

/**
 * "How we know": where a record's facts came from and what a model decided,
 * closed under one quiet link and findable by the browser's find. A client
 * component, because the Collapsible's parts can't be read off its module
 * from a server component.
 */
export function HowWeKnow({ children }: { children: ReactNode }) {
  return (
    <Collapsible.Root className={styles["provenance"]}>
      <Collapsible.Trigger className={styles["provenanceTrigger"]}>
        How we know
        <ChevronRight aria-hidden />
      </Collapsible.Trigger>
      <Collapsible.Panel hiddenUntilFound className={styles["provenancePanel"]}>
        {children}
      </Collapsible.Panel>
    </Collapsible.Root>
  );
}
