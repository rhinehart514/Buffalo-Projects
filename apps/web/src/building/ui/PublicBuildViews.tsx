import type { ReactNode } from "react";

import { PrintExhibit } from "./PrintExhibit";
import "./building.css";

import { BUILD_AREA_PATH, buildAreaHref } from "@/components/public/buildArea";
import type { publicExhibit } from "@/exhibits/core";
import type { publicOutput } from "@/weeklyProduction/core";

type Exhibit = NonNullable<ReturnType<typeof publicExhibit>>;
type Output = NonNullable<ReturnType<typeof publicOutput>>;

export function PublicBuildFrame({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <div className="build-public">
      <header className="build-heading">
        <div>
          <h1>{title}</h1>
          <p>{description}</p>
        </div>
        <div className="build-links build-no-print">
          <a href={BUILD_AREA_PATH}>Build</a>
          <a href={buildAreaHref("asks")}>Asks and offers</a>
          <a href={buildAreaHref("exhibits")}>Exhibits</a>
          <a href={buildAreaHref("production")}>Production</a>
          <a href="/app?view=projects">Your projects</a>
        </div>
      </header>
      {children}
    </div>
  );
}

export function OutputView({ output }: { output: Output }) {
  return (
    <article className="build-exhibit">
      <p>
        Week of {output.week} · {output.shipped ? "Shipped" : ""}
        {output.shipped && output.opened ? " and " : ""}
        {output.opened ? "opened" : ""}
      </p>
      <dl>
        <div>
          <dt>What became usable</dt>
          <dd>{output.result}</dd>
        </div>
        <div>
          <dt>Artifact</dt>
          <dd>
            <a
              href={output.artifactUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              Open the result
            </a>{" "}
            · {output.artifactVersion}
          </dd>
        </div>
        <div>
          <dt>Qualifying date</dt>
          <dd>{output.qualifiedOn}</dd>
        </div>
        <div>
          <dt>Maintenance</dt>
          <dd>{output.maintainer}</dd>
        </div>
      </dl>
      {output.shipment ? (
        <p>
          <a
            href={output.shipment.deliveryEvidenceUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            Inspect delivery evidence
          </a>
        </p>
      ) : null}
      {output.openSource ? (
        <section className="build-panel">
          <h2>Use or build on it</h2>
          <div className="build-links">
            <a href={output.openSource.sourceUrl}>Source files</a>
            <a href={output.openSource.licenseUrl}>
              {output.openSource.license} license
            </a>
            <a href={output.openSource.readmeUrl}>README</a>
            <a href={output.openSource.instructionsUrl}>Use instructions</a>
            <a href={output.openSource.contributionUrl}>Contribute</a>
          </div>
          <p>{output.openSource.limitations}</p>
        </section>
      ) : null}
      <small>
        Published by an authorized owner. Recorded {output.recordedAt}; approved{" "}
        {output.approvedAt}. The evidence is an owner’s attestation, not an
        independent audit.
      </small>
    </article>
  );
}

export function ExhibitView({
  exhibit,
  qr,
}: {
  exhibit: Exhibit;
  qr?: ReactNode;
}) {
  return (
    <article className="build-exhibit">
      <div className="build-actions">
        <span>{exhibit.format}</span>
        <PrintExhibit />
      </div>
      <dl>
        <div>
          <dt>What we tried to make happen</dt>
          <dd>{exhibit.question}</dd>
        </div>
        <div className="build-columns">
          <div>
            <dt>Before</dt>
            <dd>{exhibit.before}</dd>
          </div>
          <div>
            <dt>Now</dt>
            <dd>{exhibit.now}</dd>
          </div>
        </div>
        {exhibit.learned ? (
          <div>
            <dt>What we learned</dt>
            <dd>{exhibit.learned}</dd>
          </div>
        ) : null}
        {exhibit.nextNeed ? (
          <div>
            <dt>What would help next</dt>
            <dd>{exhibit.nextNeed}</dd>
          </div>
        ) : null}
      </dl>
      {exhibit.demoUrl ? (
        <p>
          <a href={exhibit.demoUrl} target="_blank" rel="noopener noreferrer">
            Try or inspect the work
          </a>
        </p>
      ) : null}
      {exhibit.evidence.length ? (
        <section className="build-panel">
          <h2>Evidence</h2>
          {exhibit.evidence.map((evidence, index) => (
            <div key={`${evidence.title}-${index}`}>
              <h3>{evidence.title}</h3>
              <div className="build-links">
                {evidence.links.map((link) => (
                  <a
                    key={link}
                    href={link}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {new URL(link).hostname}
                  </a>
                ))}
              </div>
            </div>
          ))}
        </section>
      ) : null}
      {exhibit.askUrl ? (
        <p>
          <a href={exhibit.askUrl}>Respond to the Project’s current ask</a>
        </p>
      ) : null}
      <div className="build-actions">
        {qr}
        <div>
          <p>{exhibit.url}</p>
          <small>
            Owner-approved version {exhibit.revision}. Public page permission
            does not reserve a table or grant venue access.
          </small>
        </div>
      </div>
    </article>
  );
}
