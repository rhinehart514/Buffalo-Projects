"use client";

import { useEffect, useRef } from "react";

import type { OpenRole, OpenRolesRead } from "../openRolesRead";
import { daysUpLabel } from "../roleField";

import styles from "./OpenRoles.module.css";

import { Panel } from "@/components/patterns/Panel";
import { Button } from "@/components/ui/Button";
import { ButtonLink } from "@/components/ui/Button";
import { AskAboutJob } from "@/exchanges/ui/AskAboutJob";

/**
 * One role, beside the list: what the employer posted, how long it has been
 * up, and the two things a person can do about it. Not modal, so the field
 * and list stay in reach; Escape and the close button put it away.
 */
export function RoleSheet({
  role,
  read,
  onClose,
}: {
  readonly role: OpenRole;
  readonly read: OpenRolesRead;
  readonly onClose: () => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, []);

  const up = daysUpLabel(role, read.historyStart);
  return (
    <Panel
      as="aside"
      // OpenRoles hands focus back to the row that opened it, so it opts out.
      returnFocus={false}
      className={styles["sheet"]}
      aria-modal="false"
      aria-labelledby="role-sheet-title"
    >
      <Button variant="surface" className={styles["close"]} onClick={onClose}>
        Close
      </Button>
      <h3
        id="role-sheet-title"
        ref={heading}
        tabIndex={-1}
        className={styles["sheetTitle"]}
      >
        {role.title}
      </h3>
      {role.pay ? <p className={styles["sheetPay"]}>{role.pay}</p> : null}
      <div className={styles["facts"]}>
        <p>{role.place}</p>
        {up ? <p>{up}</p> : null}
        {role.returns > 0 ? (
          <p>
            Came back after closing{" "}
            {role.returns === 1 ? "once" : `${role.returns} times`}
          </p>
        ) : null}
        {role.said ? <p className={styles["sheetSaid"]}>{role.said}</p> : null}
      </div>
      <div className={styles["actions"]}>
        {role.applyHref ? (
          <ButtonLink
            href={role.applyHref}
            target="_blank"
            rel="noreferrer nofollow"
            variant="primary"
          >
            Apply on {read.organizationName}’s site
          </ButtonLink>
        ) : null}
        <AskAboutJob
          jobId={role.jobId}
          title={role.title}
          employer={read.organizationName}
          organizationSlug={read.organizationSlug}
        />
      </div>
    </Panel>
  );
}
