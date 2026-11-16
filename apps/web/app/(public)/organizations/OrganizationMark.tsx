import styles from "./OrganizationMark.module.css";
import type { OrganizationPicture } from "./pictures";

/** Two letters for a mark: "Kaleida Health" is KH, "Wegmans" is WE. */
export function monogram(name: string): string {
  const words = name.split(/[\s/&-]+/u).filter((word) => /^\p{L}/u.test(word));
  const first = words[0] ?? name;
  return (
    words.length > 1
      ? `${first.slice(0, 1)}${words[1]!.slice(0, 1)}`
      : first.slice(0, 2)
  ).toUpperCase();
}

/**
 * The organization's square tile: a real picture when we hold one, else its
 * two letters. Never a made-up logo.
 */
export function OrganizationMark({
  name,
  picture = null,
  size = "row",
}: {
  readonly name: string;
  readonly picture?: OrganizationPicture | null;
  readonly size?: "row" | "page";
}) {
  return (
    <span
      className={styles["mark"]}
      data-size={size}
      data-kind={picture?.kind}
      aria-hidden="true"
    >
      {picture ? (
        <img src={picture.src} alt="" loading="lazy" decoding="async" />
      ) : (
        monogram(name)
      )}
    </span>
  );
}
