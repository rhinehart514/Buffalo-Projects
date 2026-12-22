import styles from "./LinkFold.module.css";

import { type IndexLink, IndexLinks } from "@/components/patterns/IndexPage";
import { ChevronRight } from "@/icons";

/**
 * A long list of links folded closed. The links stay in the HTML, so a search
 * engine follows every one and the browser's find still opens it.
 */
export function LinkFold({
  title,
  links,
}: {
  title: string;
  links: readonly IndexLink[];
}) {
  if (!links.length) {
    return null;
  }
  return (
    <details className={styles["fold"]}>
      <summary>
        <ChevronRight size={12} aria-hidden />
        {title}
        <span>{links.length.toLocaleString("en-US")}</span>
      </summary>
      <IndexLinks title={title} hideTitle links={links} />
    </details>
  );
}
