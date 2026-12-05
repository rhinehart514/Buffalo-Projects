import styles from "./DirectorySwitch.module.css";

import { Link } from "@/components/common/Link";
import { publicProfilesOpen } from "@/domain/publicProfiles";

const KINDS = [
  { id: "builders", href: "/builders", label: "Builders" },
  { id: "organizations", href: "/organizations", label: "Organizations" },
] as const;

/**
 * The two kinds of Record, one tap apart. People and organizations have
 * different purposes, so they keep separate directories; this makes the
 * difference visible and the move between them one link.
 */
export function DirectorySwitch({
  current,
}: {
  current: (typeof KINDS)[number]["id"];
}) {
  // With builder profiles closed there is only one directory to switch to.
  if (!publicProfilesOpen()) {
    return null;
  }
  return (
    <nav className={styles["switch"]} aria-label="Directory">
      {KINDS.map((kind) => (
        <Link
          key={kind.id}
          href={kind.href}
          aria-current={kind.id === current ? "page" : undefined}
          className={styles["link"]}
        >
          {kind.label}
        </Link>
      ))}
    </nav>
  );
}
