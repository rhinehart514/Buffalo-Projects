import styles from "./PartyName.module.css";

import { Link } from "@/components/common/Link";
import { Face } from "@/components/ui/Face";
import { Mark } from "@/components/ui/Mark";
import { organizationMark } from "@/organizations/marks";
import { initials } from "@/profile/modelShared";

/**
 * Someone named on a page, with their picture: a person's Face (their photo
 * when we hold it, else their initials), an Organization's Mark (the logo we
 * hold, else its letters). The name links to their page when they have one.
 */
export function PartyName({
  kind,
  name,
  path,
  photo = null,
}: {
  kind: "builder" | "organization";
  name: string;
  path?: string | null | undefined;
  /** A person's own picture, when the page already holds it. */
  photo?: string | null | undefined;
}) {
  const picture =
    kind === "organization" ? (
      <Mark name={name} src={organizationMark(name)?.src} size="sm" />
    ) : (
      <Face
        person={{ name, initials: initials(name) || "?", photo: photo ?? null }}
        size={24}
      />
    );
  return (
    <span className={styles["party"]}>
      {picture}
      {path ? <Link href={path}>{name}</Link> : <span>{name}</span>}
    </span>
  );
}
