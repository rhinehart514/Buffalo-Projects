"use client";

import Link from "next/link";
import type { ReactNode } from "react";

import styles from "../ProjectPage.module.css";

import { useProfileOwner } from "@/profile/owner";
import { ProjectAsksSection } from "@/profile/ProjectAsksSection";
import { ProjectIncomingSection } from "@/profile/ProjectIncoming";
import { ProjectParticipationSection } from "@/profile/ProjectParticipation";

import "@/tokens/profileInstrument.css";

/**
 * The owner edits where they look. The server draws this project's page for
 * everyone; when the signed-in reader is the person whose page it is, the
 * same places carry their controls: the asks become editable, what came in
 * shows with them, and who took part can be confirmed or named. Until the
 * reader is known to be the owner, everyone gets the visitor's page.
 */
export function OwnerOr({
  handle,
  part,
  projectId,
  isPublic,
  className,
  children,
}: {
  handle: string;
  /** Which place on the page this stands in for. */
  part: "asks" | "people";
  projectId: string;
  isPublic: boolean;
  /** Where the place sits in the sheet. */
  className?: string;
  /** The visitor's version of this place. */
  children: ReactNode;
}) {
  const owner = useProfileOwner(handle) !== null;
  if (!owner) {
    return <>{children}</>;
  }
  const place = `${styles["plate"]} ${styles["owner"]} ${className ?? ""}`;
  if (part === "people") {
    return (
      <section className={place} data-instrument="" aria-label="Who took part">
        <ProjectParticipationSection
          projectId={projectId}
          isPublic={isPublic}
        />
      </section>
    );
  }
  return (
    <section className={place} data-instrument="" aria-label="Asks">
      <ProjectAsksSection projectId={projectId} isPublic={isPublic} />
      <ProjectIncomingSection projectId={projectId} />
      <p className={styles["quiet"]}>
        Stage, sharing and who to send it to are in{" "}
        <Link href="/app?view=projects">your projects</Link>.
      </p>
    </section>
  );
}
