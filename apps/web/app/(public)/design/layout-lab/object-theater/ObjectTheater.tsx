"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";

import styles from "./ObjectTheater.module.css";

import { BuffaloProjectsMark } from "@/components/public/BuffaloProjectsMark";
import { Button } from "@/components/ui/Button";

export type TheaterStage = "organization" | "space" | "profile" | "handoff";
type ProfileAudience = "private" | "link" | "public";

const STAGES = [
  {
    id: "organization" as const,
    number: "01",
    label: "Organization",
    token: "ORG / ARCA",
    state: "Source-backed",
  },
  {
    id: "space" as const,
    number: "02",
    label: "Space",
    token: "PLACE / 469",
    state: "Draft",
  },
  {
    id: "profile" as const,
    number: "03",
    label: "Profile edit",
    token: "PERSON / MT",
    state: "Owner-controlled",
  },
  {
    id: "handoff" as const,
    number: "04",
    label: "Claim handoff",
    token: "GRANT / ARCA",
    state: "Not granted",
  },
] as const;

const STAGE_STATE: Record<TheaterStage, (typeof STAGES)[number]> = {
  organization: STAGES[0],
  space: STAGES[1],
  profile: STAGES[2],
  handoff: STAGES[3],
};

const ORGANIZATION_CLAIMS = [
  {
    number: "01",
    assertion: "ARCA appears in the current Buffalo jobs record.",
    source: "ARCA careers",
    observed: "Observed Aug 26, 2026",
    boundary: "The employer owns the opening and hiring decision.",
  },
  {
    number: "02",
    assertion: "Ten current openings were attributed to this identity.",
    source: "Buffalo Projects jobs snapshot",
    observed: "10 published records",
    boundary: "A snapshot does not guarantee an opening is still available.",
  },
  {
    number: "03",
    assertion: "No Organization steward has authored this public record.",
    source: "Buffalo Projects stewardship state",
    observed: "Unclaimed",
    boundary: "Stewardship can change authored facts, not source-owned Jobs.",
  },
] as const;

const PROFILE_AUDIENCES = [
  {
    id: "private" as const,
    label: "Only Maya",
    note: "No public page",
  },
  {
    id: "link" as const,
    label: "Exact link",
    note: "Not indexed",
  },
  {
    id: "public" as const,
    label: "Public",
    note: "May be indexed",
  },
] as const;

const AUDIENCE_SUMMARY: Record<ProfileAudience, string> = {
  private: "Only Maya can open this Profile.",
  link: "Anyone with the exact tokenized link can open this Profile.",
  public: "Anyone can open this Profile, and it may appear in public indexes.",
};

function OrganizationStage() {
  return (
    <section
      className={`${styles["stage"]} ${styles["organizationStage"]}`}
      aria-labelledby="organization-title"
    >
      <div className={styles["organizationIdentity"]}>
        <p>Synthetic study record / Public Organization</p>
        <h1 id="organization-title">ARCA</h1>
        <span>Three assertions. Three bounded sources.</span>
      </div>

      <div className={styles["claimStack"]}>
        {ORGANIZATION_CLAIMS.map((claim) => (
          <article className={styles["claimBand"]} key={claim.number}>
            <span className={styles["claimNumber"]}>{claim.number}</span>
            <h2>{claim.assertion}</h2>
            <div className={styles["claimTrace"]} aria-hidden="true" />
            <dl>
              <div>
                <dt>Asserted by</dt>
                <dd>{claim.source}</dd>
              </div>
              <div>
                <dt>State</dt>
                <dd>{claim.observed}</dd>
              </div>
              <div>
                <dt>Boundary</dt>
                <dd>{claim.boundary}</dd>
              </div>
            </dl>
          </article>
        ))}
      </div>

      <div className={styles["correctionLine"]}>
        <span>See something wrong?</span>
        <Link href="/organizations/arca/corrections">
          Attach a correction to the claim →
        </Link>
      </div>
    </section>
  );
}

function SpaceStage() {
  return (
    <section
      className={`${styles["stage"]} ${styles["spaceStage"]}`}
      aria-labelledby="space-title"
    >
      <div className={styles["spaceDrawing"]}>
        <Image
          src="/places/469-franklin/building.webp"
          alt="Line drawing of 469 Franklin Makerspace in Buffalo"
          fill
          priority
          sizes="(max-width: 700px) 100vw, 76vw"
        />
        <div className={styles["drawingGrid"]} aria-hidden="true" />
      </div>

      <div className={`${styles["planNote"]} ${styles["operatorNote"]}`}>
        <span>01 / Operator</span>
        <strong>469 runs the place.</strong>
        <small>Access, building rules, safety, equipment.</small>
      </div>
      <div className={`${styles["planNote"]} ${styles["technologyNote"]}`}>
        <span>02 / Technology</span>
        <strong>Buffalo Projects runs its tools.</strong>
        <small>Only if the operator confirms the relationship.</small>
      </div>
      <div className={`${styles["planNote"]} ${styles["statusNote"]}`}>
        <span>03 / Publication</span>
        <strong>Draft. Not active.</strong>
        <small>No Session, seat, or operating schedule is confirmed.</small>
      </div>

      <div className={styles["spaceTitle"]}>
        <p>Plan section / independently operated Place</p>
        <h1 id="space-title">469 Franklin</h1>
      </div>

      <ol className={styles["readinessLine"]} aria-label="Space readiness">
        <li data-state="known">
          <span>Place</span>
          <strong>Observed</strong>
        </li>
        <li data-state="open">
          <span>Operator</span>
          <strong>Awaiting confirmation</strong>
        </li>
        <li data-state="open">
          <span>Access</span>
          <strong>Unknown</strong>
        </li>
        <li data-state="open">
          <span>Session</span>
          <strong>Not active</strong>
        </li>
      </ol>
    </section>
  );
}

function ProfileStage() {
  const [audience, setAudience] = useState<ProfileAudience>("public");

  return (
    <section
      className={`${styles["stage"]} ${styles["profileStage"]}`}
      aria-labelledby="profile-title"
    >
      <div className={styles["profileHeading"]}>
        <p>Synthetic Profile / private editing study</p>
        <h1 id="profile-title">Shape the projection, not the person.</h1>
      </div>

      <div className={styles["audienceOrbit"]}>
        {PROFILE_AUDIENCES.map((option) => (
          <Button
            variant="ghost"
            size="content"
            type="button"
            key={option.id}
            aria-pressed={audience === option.id}
            onClick={() => setAudience(option.id)}
          >
            <span>{option.label}</span>
            <small>{option.note}</small>
          </Button>
        ))}

        <article
          className={styles["publicProjection"]}
          data-audience={audience}
        >
          <header>
            <span>buffaloprojects.com/b/maya</span>
            <i>
              {audience === "public"
                ? "Published"
                : audience === "link"
                  ? "Link only"
                  : "Private"}
            </i>
          </header>
          <div className={styles["profileIdentity"]}>
            <span aria-hidden="true">MT</span>
            <div>
              <p>Builder Profile</p>
              <h2>Maya Torres</h2>
              <strong>
                Making tools that help local teams see their work.
              </strong>
            </div>
          </div>
          <div className={styles["profileEvidence"]}>
            <div>
              <span>Current Project</span>
              <strong>Neighborhood inventory</strong>
            </div>
            <div>
              <span>Published evidence</span>
              <strong>2 releases · 4 updates</strong>
            </div>
            <div>
              <span>Capabilities</span>
              <strong>Research · Product · Code</strong>
            </div>
          </div>
          {audience === "private" ? (
            <div className={styles["projectionVeil"]}>Private preview</div>
          ) : null}
        </article>
      </div>

      <output className={styles["audienceReceipt"]} aria-live="polite">
        <span>Audience now</span>
        <strong>{AUDIENCE_SUMMARY[audience]}</strong>
        <small>
          Private Projects and work entries remain private in every Profile
          mode.
        </small>
      </output>
    </section>
  );
}

function HandoffStage() {
  const [reviewed, setReviewed] = useState(false);

  return (
    <section
      className={`${styles["stage"]} ${styles["handoffStage"]}`}
      aria-labelledby="handoff-title"
    >
      <div className={styles["handoffOrigin"]} aria-hidden="true">
        <span>Public record</span>
        <strong>ARCA</strong>
        <i>Source-backed facts remain visible</i>
      </div>
      <div className={styles["handoffDestination"]} aria-hidden="true">
        <span>Destination</span>
        <strong>Stewardship review</strong>
        <i>Authority is checked before editing</i>
      </div>

      <div className={styles["threshold"]}>
        <span className={styles["thresholdIndex"]}>
          04 / AUTHORITY THRESHOLD
        </span>
        <h1 id="handoff-title">Request stewardship for ARCA</h1>
        <p>
          Your account identifies you. It does not prove that you can speak for
          this Organization.
        </p>
        <dl>
          <div>
            <dt>Return to</dt>
            <dd>ARCA stewardship request</dd>
          </div>
          <div>
            <dt>Requested grant</dt>
            <dd>Edit Organization-authored facts</dd>
          </div>
          <div>
            <dt>Not granted</dt>
            <dd>Control of Jobs, Events, people, or decisions</dd>
          </div>
        </dl>
        <Button
          variant="ghost"
          size="content"
          type="button"
          onClick={() => setReviewed((current) => !current)}
        >
          {reviewed ? "Boundary understood" : "Review the access boundary"}
        </Button>
        <output aria-live="polite">
          {reviewed
            ? "Next step: sign in, then provide evidence of authority."
            : "No permission changes on this study page."}
        </output>
      </div>
    </section>
  );
}

export function ObjectTheater({
  initialStage = "organization",
}: {
  initialStage?: TheaterStage;
}) {
  const [stage, setStage] = useState<TheaterStage>(initialStage);
  const activeStage = STAGE_STATE[stage];

  return (
    <main className={styles["page"]} data-object-theater>
      <header className={styles["theaterHeader"]}>
        <Link href="/" aria-label="Buffalo Projects">
          <BuffaloProjectsMark className={styles["mark"]} />
        </Link>
        <p>
          Object Theater <span>/ interaction study</span>
        </p>
        <small>Fixed synthetic content · not a public product claim</small>
      </header>

      <nav className={styles["stageSwitch"]} aria-label="Object Theater states">
        {STAGES.map((option) => (
          <Button
            variant="ghost"
            size="content"
            type="button"
            key={option.id}
            aria-label={`${option.number} ${option.label}`}
            aria-pressed={stage === option.id}
            onClick={() => setStage(option.id)}
          >
            <span>{option.number}</span>
            <strong>{option.label}</strong>
          </Button>
        ))}
      </nav>

      <div className={styles["objectToken"]} role="status" aria-live="polite">
        <span>{activeStage.token}</span>
        <i>{activeStage.state}</i>
      </div>

      <div className={styles["stageFrame"]} key={stage}>
        {stage === "organization" ? <OrganizationStage /> : null}
        {stage === "space" ? <SpaceStage /> : null}
        {stage === "profile" ? <ProfileStage /> : null}
        {stage === "handoff" ? <HandoffStage /> : null}
      </div>
    </main>
  );
}
