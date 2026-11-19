"use client";

import type { ColumnSharing } from "@buffalo/schema";
import { useEffect, useState } from "react";

import type { ResultColumn } from "../resultsModel";

import styles from "./Chrome.module.css";
import { ChromeMenu } from "./ChromeMenu";

import { Icon } from "@/components/ui/Icon";
import { connectionsApi } from "@/connections/ui/connectionsApi";
import { SHARING_WORDS } from "@/connections/visibility";

/**
 * A connection's column name, with who can see it. What Vercel or Stripe
 * posts is the owner's and their team's until the owner lets it out, so the
 * header says so at rest and the menu changes it.
 */
export function ColumnHead({ column }: { column: ResultColumn }) {
  const [shared, setShared] = useState<readonly string[] | null>(null);
  useEffect(() => {
    let live = true;
    connectionsApi
      .sharedColumns()
      .then((keys) => live && setShared(keys))
      .catch(() => live && setShared([]));
    return () => {
      live = false;
    };
  }, []);
  const sharing: ColumnSharing = shared?.includes(column.key) ? "link" : "team";
  const choose = (next: ColumnSharing) => {
    const before = shared ?? [];
    setShared(
      next === "link"
        ? [...before.filter((key) => key !== column.key), column.key]
        : before.filter((key) => key !== column.key),
    );
    connectionsApi.shareColumn(column.key, next).catch(() => setShared(before));
  };
  return (
    <ChromeMenu
      label={`Who can see ${column.label}`}
      heading={{ label: "Who can see" }}
      placement="below"
      align="start"
      rows={(Object.keys(SHARING_WORDS) as ColumnSharing[]).map((value) => ({
        id: value,
        label: SHARING_WORDS[value],
        note:
          value === "team"
            ? "You and your team"
            : "Anyone you send a link to. Never a public page.",
        checked: sharing === value,
        onSelect: () => choose(value),
      }))}
      trigger={({ ref, open, menuId, toggle }) => (
        <button
          ref={ref}
          type="button"
          className={styles["columnHead"]}
          aria-haspopup="menu"
          aria-expanded={open}
          aria-controls={open ? menuId : undefined}
          title={`${column.label}: ${SHARING_WORDS[sharing]}`}
          onClick={toggle}
        >
          <span className={styles["columnHeadName"]}>
            {column.label}
            <Icon name="chevronDown" size={12} />
          </span>
          <span className={styles["columnHeadNote"]}>
            {SHARING_WORDS[sharing]}
          </span>
        </button>
      )}
    />
  );
}
