"use client";

import Link from "next/link";
import { useState } from "react";

import styles from "./NetworkLaunchStudy.module.css";

import { BuffaloProjectsMark } from "@/components/public/BuffaloProjectsMark";
import { Button } from "@/components/ui/Button";

type Direction = "record" | "network" | "desk";
type Subject = "organization" | "space" | "profile";

const directions = [
  {
    id: "record" as const,
    number: "01",
    name: "The living record",
    role: "Public foundation",
    thesis:
      "One calm public presence leads with what is true now, then reveals activity, relationships, and ownership in context.",
  },
  {
    id: "network" as const,
    number: "02",
    name: "The network lens",
    role: "Discovery",
    thesis:
      "The Map reveals Organizations, Spaces, and people as connected actors without becoming another directory.",
  },
  {
    id: "desk" as const,
    number: "03",
    name: "The publishing desk",
    role: "Operation",
    thesis:
      "An authorized owner sees the next blocker, edits owned facts, previews the public result, and publishes deliberately.",
  },
] as const;

const subjects = {
  organization: {
    label: "Organization",
    name: "ARCA",
    state: "Source-backed · stewardship available",
    statement:
      "A Buffalo company with current openings compiled from credited sources.",
    facts: ["10 current Jobs", "1 credited source", "Observed Aug 26"],
    publicHref: "/organizations/arca",
    publicAction: "Open public record",
    ownerHref: "/organizations/arca/claim",
    ownerAction: "Request stewardship",
  },
  space: {
    label: "Space",
    name: "469 Franklin",
    state: "Draft · awaiting operator confirmation",
    statement:
      "A planned Space record that cannot appear active until its operator confirms it.",
    facts: ["469 Franklin Street", "Operator unconfirmed", "Not active"],
    publicHref: "/spaces/469-franklin",
    publicAction: "Open draft record",
    ownerHref: "/manage",
    ownerAction: "Open managed resources",
  },
  profile: {
    label: "Profile",
    name: "Your Builder page",
    state: "Owner-published · optional",
    statement:
      "A person chooses the current work and evidence that represent them publicly.",
    facts: ["Current Projects", "Chosen capabilities", "Public evidence"],
    publicHref: "/app/settings#privacy",
    publicAction: "Prepare your profile",
    ownerHref: "/app/settings#privacy",
    ownerAction: "Preview and publish",
  },
} as const;

function subjectLink(direction: Direction, subject: Subject) {
  const value = subjects[subject];
  if (direction === "network") {
    return { href: "/", label: "Open the Map" };
  }
  if (direction === "desk") {
    return { href: value.ownerHref, label: value.ownerAction };
  }
  return { href: value.publicHref, label: value.publicAction };
}

export function NetworkLaunchStudy() {
  const [direction, setDirection] = useState<Direction>("record");
  const [subject, setSubject] = useState<Subject>("organization");
  const selectedDirection =
    directions.find((candidate) => candidate.id === direction) ?? directions[0];
  const selectedSubject = subjects[subject];
  const action = subjectLink(direction, subject);

  return (
    <main className={styles["page"]}>
      <header className={styles["header"]}>
        <Link href="/" aria-label="Buffalo Projects">
          <BuffaloProjectsMark className={styles["mark"]} />
        </Link>
        <p>Internal study · not a public product claim</p>
      </header>

      <section className={styles["intro"]}>
        <p>Organizations · Spaces · Profiles</p>
        <h1>One network. Three interface roles.</h1>
        <span>
          Compare the public presence, discovery context, and private operating
          surface without changing the underlying facts or authority.
        </span>
      </section>

      <div className={styles["directions"]} aria-label="Design directions">
        {directions.map((candidate) => (
          <Button
            key={candidate.id}
            variant="ghost"
            size="content"
            aria-pressed={candidate.id === direction}
            className={styles["direction"]}
            onClick={() => setDirection(candidate.id)}
          >
            <span>{candidate.number}</span>
            <strong>{candidate.name}</strong>
            <small>{candidate.role}</small>
          </Button>
        ))}
      </div>

      <section className={styles["study"]}>
        <div className={styles["studyNav"]}>
          <div>
            <span>Now viewing</span>
            <strong>{selectedDirection.name}</strong>
          </div>
          <div className={styles["subjects"]} aria-label="Presence type">
            {(Object.keys(subjects) as Subject[]).map((candidate) => (
              <Button
                key={candidate}
                variant="ghost"
                size="sm"
                aria-pressed={candidate === subject}
                onClick={() => setSubject(candidate)}
              >
                {subjects[candidate].label}
              </Button>
            ))}
          </div>
        </div>

        <div className={styles["preview"]} data-direction={direction}>
          <p>
            {selectedSubject.label} / {selectedDirection.role}
          </p>
          <h2>{selectedSubject.name}</h2>
          <span className={styles["state"]}>{selectedSubject.state}</span>
          <p className={styles["statement"]}>{selectedSubject.statement}</p>
          <ul>
            {selectedSubject.facts.map((fact) => (
              <li key={fact}>{fact}</li>
            ))}
          </ul>
          <Link className={styles["action"]} href={action.href}>
            {action.label} →
          </Link>
        </div>
      </section>

      <section className={styles["notes"]}>
        <div>
          <p>Direction thesis</p>
          <h2>{selectedDirection.name}</h2>
        </div>
        <p>{selectedDirection.thesis}</p>
      </section>

      <footer className={styles["recommendation"]}>
        <p>Recommendation</p>
        <h2>
          Launch the living record. Attach the other two where they belong.
        </h2>
      </footer>
    </main>
  );
}
