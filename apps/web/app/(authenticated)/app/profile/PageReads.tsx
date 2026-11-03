import { Link } from "next-view-transitions";
import { useState } from "react";

import styles from "./Profile.module.css";

import { ArrowRight } from "@/icons";
import { pageReads, type OwnerProject } from "@/record/ownerReads";

/**
 * How your public page reads to a visitor today, and the one or two projects
 * that have gone quiet. It appears only when the page is visible to someone,
 * lists nothing when nothing needs attention, and every row links to the place
 * the update is made. Nothing here asks for a form.
 */
export function PageReads({
  privacy,
  projects,
  nowMs: fixedNowMs,
}: {
  privacy: "private" | "link" | "public" | undefined;
  projects: readonly OwnerProject[];
  /** Fixed in tests; the browser's clock otherwise. */
  nowMs?: number;
}) {
  const [clock] = useState(() => Date.now());
  const reads = pageReads({ privacy, projects, nowMs: fixedNowMs ?? clock });
  if (!reads.visible) {
    return null;
  }
  const { freshness, nudges } = reads;
  return (
    <section className={styles["section"]} aria-labelledby="reads-heading">
      <div className={styles["sectionHead"]}>
        <div>
          <h2 id="reads-heading" className={styles["readsHeading"]}>
            How visitors read your page
          </h2>
          <p>
            {freshness
              ? `Your public projects were last updated ${freshness.ago}, ${freshness.date}.${
                  freshness.tone === "stale"
                    ? " Visitors are told it may be out of date."
                    : ""
                }`
              : "No project is public yet, so visitors see your introduction only."}
          </p>
        </div>
      </div>
      {nudges.length > 0 ? (
        <ul className={styles["nudges"]}>
          {nudges.map((nudge) => (
            <li key={nudge.projectId}>
              <span>
                <strong>{nudge.title}</strong> was last updated {nudge.ago}.
              </span>
              <Link
                className={styles["textLink"]}
                href={`/app/${encodeURIComponent(nudge.projectId)}`}
              >
                Log an update <ArrowRight size={16} aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      ) : freshness ? (
        <p className={styles["quiet"]}>Nothing needs attention.</p>
      ) : null}
    </section>
  );
}
