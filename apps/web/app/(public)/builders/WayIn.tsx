"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import styles from "./Builders.module.css";

import { ButtonLink } from "@/components/ui/Button";
import { clientRequest } from "@/lib/http/clientRequest";
import { useAuthStore } from "@/stores/authStore";
import { logger } from "@/utils/logger";
import { betaAdmissionResponseSchema } from "@/waitlist/contracts";

/** Where someone already let in goes: their own work. */
const OWN_WORK = { href: "/app", label: "Open your projects" } as const;

export interface WayInTarget {
  readonly href: string;
  readonly label: string;
}

/** Whether the signed-in caller is let into the beta, as the server says. */
export async function readBetaAdmission(): Promise<boolean> {
  return betaAdmissionResponseSchema.parse(
    await clientRequest<unknown>("/api/account/beta", { cache: "no-store" }),
  ).admitted;
}

type ReadAdmission = typeof readBetaAdmission;

/**
 * Whether the signed-in reader is already let into the beta. Signed out, or
 * until the answer arrives, they are not, so the server's door stays.
 */
function useAdmitted(readAdmission: ReadAdmission): boolean {
  const user = useAuthStore((state) => state.user);
  const [admitted, setAdmitted] = useState(false);
  useEffect(() => {
    setAdmitted(false);
    if (!user) {
      return undefined;
    }
    let live = true;
    void (async () => {
      try {
        const answer = await readAdmission();
        if (live) {
          setAdmitted(answer);
        }
      } catch (error) {
        // A failed check leaves the door the server drew, which still works:
        // the waitlist page sends someone already let in on to their work.
        logger.warn("Beta admission check failed on /builders:", error);
      }
    })();
    return () => {
      live = false;
    };
  }, [user, readAdmission]);
  return admitted;
}

/** The hero's line: the way in, or the way back to your own work. */
export function HeroWayIn({
  door,
  readAdmission = readBetaAdmission,
}: {
  door: WayInTarget;
  readAdmission?: ReadAdmission;
}) {
  const admitted = useAdmitted(readAdmission);
  return admitted ? (
    <Link className={styles["textLink"]} href={OWN_WORK.href}>
      {OWN_WORK.label}
    </Link>
  ) : (
    <Link className={styles["textLink"]} href={door.href}>
      Making something? {door.label}
    </Link>
  );
}

/** The empty directory's action: the way in, or the way back to your work. */
export function DoorWayIn({
  door,
  aside,
  readAdmission = readBetaAdmission,
}: {
  door: WayInTarget;
  aside: string;
  readAdmission?: ReadAdmission;
}) {
  const admitted = useAdmitted(readAdmission);
  const target = admitted ? OWN_WORK : door;
  return (
    <div className={styles["actions"]}>
      <ButtonLink render={<Link href={target.href} />}>
        {target.label}
      </ButtonLink>
      {admitted ? null : <p className={styles["aside"]}>{aside}</p>}
    </div>
  );
}
