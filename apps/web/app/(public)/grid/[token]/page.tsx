import { ANALYSES } from "@buffalo/schema";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { listChecksForLink } from "@/connections/linkChecks";
import { publicProfilesOpen } from "@/domain/publicProfiles";
import { publicPageMetadata } from "@/lib/publicPages";
import { checkOpacity, choiceFor, isPreviewUrl } from "@/projectImport/model";
import { importedStage, stageWords } from "@/projectImport/productState";
import { ownerForShare, readImportState } from "@/projectImport/store";
import styles from "@/projectImport/ui/ProjectGrid.module.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = publicPageMetadata({
  title: "A builder's projects",
  robots: { index: false, follow: false },
});

/**
 * A shared, read-only grid. Shows only what the owner keeps on their grid,
 * never commit messages or check details, and nothing at all once the owner
 * turns the link off.
 */
export default async function SharedGrid({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const uid = publicProfilesOpen() ? await ownerForShare(token) : null;
  if (!uid) {
    notFound();
  }
  const [state, checks] = await Promise.all([
    readImportState(uid),
    listChecksForLink(uid),
  ]);
  if (!state || state.shareToken !== token) {
    notFound();
  }

  const checked = new Set(checks.map((check) => check.repo));
  const shown = state.projects.filter(
    (project) => choiceFor(state, project, checked).show,
  );
  const cell = new Map(
    checks.map((check) => [`${check.repo}|${check.analysis}`, check]),
  );

  return (
    <div className={`${styles["page"]} ${styles["publicPage"]}`}>
      <div className={styles["main"]}>
        <header className={styles["head"]}>
          <h1 className={styles["title"]}>{state.login}&apos;s projects</h1>
          <p className={styles["meta"]}>
            {shown.length} projects, read from GitHub on{" "}
            {new Date(state.importedAt).toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
            })}
            . Checks were run by the owner&apos;s own agents; simulated results
            say so.
          </p>
        </header>
        <div
          className={styles["grid"]}
          role="table"
          aria-label={`${state.login}'s projects`}
        >
          <div className={styles["headRow"]} role="row">
            <span className={styles["projectCol"]} role="columnheader">
              Project
            </span>
            <span className={styles["siteCol"]} role="columnheader">
              Site
            </span>
            <span className={styles["deployCol"]} role="columnheader">
              Deploys
            </span>
            {ANALYSES.map((analysis) => (
              <span
                key={analysis.key}
                className={styles["cellCol"]}
                role="columnheader"
              >
                {analysis.label}
              </span>
            ))}
          </div>
          {shown.map((project) => {
            const name =
              choiceFor(state, project, checked).title ?? project.name;
            const site =
              project.liveUrl && !isPreviewUrl(project.liveUrl)
                ? project.liveUrl
                : null;
            return (
              <div key={project.fullName} className={styles["row"]} role="row">
                <span
                  className={`${styles["projectCol"]} ${styles["project"]}`}
                >
                  <span>
                    <strong>{site ? <a href={site}>{name}</a> : name}</strong>
                    <em>{stageWords(importedStage(project, Date.now()))}</em>
                  </span>
                </span>
                <span className={`${styles["siteCol"]} ${styles["mono"]}`}>
                  {site ? (project.liveStatus ?? "—") : "—"}
                </span>
                <span className={styles["deployCol"]}>
                  {project.deployHistory.length ? (
                    <span className={styles["strip"]}>
                      {[...project.deployHistory]
                        .reverse()
                        .map((mark, index) => (
                          <i key={index} data-mark={mark} />
                        ))}
                    </span>
                  ) : (
                    <span className={styles["mono"]}>—</span>
                  )}
                </span>
                {ANALYSES.map((analysis) => {
                  const check = cell.get(`${project.fullName}|${analysis.key}`);
                  return check ? (
                    <span
                      key={analysis.key}
                      className={`${styles["cellCol"]} ${styles["cell"]}`}
                      style={{ opacity: checkOpacity(check) }}
                    >
                      <span
                        className={
                          check.tone === "if"
                            ? styles["late"]
                            : check.tone === "no"
                              ? styles["fail"]
                              : undefined
                        }
                      >
                        {check.verdict}
                        {check.simulated ? "*" : ""}
                      </span>
                    </span>
                  ) : (
                    <span
                      key={analysis.key}
                      className={`${styles["cellCol"]} ${styles["empty"]}`}
                    />
                  );
                })}
              </div>
            );
          })}
          <p className={styles["meta"]}>
            * Simulated by an agent, not real customers.
          </p>
        </div>
      </div>
    </div>
  );
}
