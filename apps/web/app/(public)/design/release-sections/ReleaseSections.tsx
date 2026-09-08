"use client";

import Image from "next/image";
import { useState } from "react";

import styles from "./Sections.module.css";

import { Button } from "@/components/ui/Button";

const sections = ["Release", "Space", "Work"] as const;
const releases = [
  {
    name: "Somewhere to make something.",
    label: "Spaces",
    title: "469 Franklin",
    detail:
      "Our initial flagship Space. Independently operated, with its Buffalo Projects details being prepared.",
    href: "/spaces/469-franklin",
    action: "Explore 469 Franklin",
  },
  {
    name: "More control over what you offer.",
    label: "Organizations",
    title: "Your information. In your hands.",
    detail:
      "Edit your organization’s information, review it before publishing, and choose where it can appear.",
    href: "/organizations",
    action: "Explore Organizations",
  },
  {
    name: "Room for your own work.",
    label: "Projects",
    title: "Keep going from here.",
    detail:
      "Develop a private Project. Return to what you saved. Decide what you want to share.",
    href: "/app",
    action: "Open Your work",
  },
] as const;
const entries = [
  {
    title: "The first version",
    date: "Today",
    kind: "Working note",
    body: "A useful first version is small enough to try with one person.",
    detail:
      "For this example, the project is a repair guide: a short set of instructions someone can actually follow. The next step is to let a reader try it and note where they get stuck.",
  },
  {
    title: "What we learned",
    date: "Yesterday",
    kind: "Observation",
    body: "The missing step was knowing what to bring.",
    detail:
      "The sample reader understood the instructions but needed the materials listed first. That changes the order of the guide, rather than adding another explanation at the end.",
  },
  {
    title: "Where it started",
    date: "Monday",
    kind: "Project idea",
    body: "Make a repair feel possible before someone starts.",
    detail:
      "A fictional project for exploring the interface. These notes stay in this browser view and do not represent real people or work.",
  },
] as const;

function Building({ className }: { className?: string }) {
  return (
    <figure className={className}>
      <Image
        src="/images/release-study/469-franklin.webp"
        alt="469 Franklin’s own illustrated view of its building"
        width={1672}
        height={941}
        priority
      />
      <figcaption>
        Illustration from <a href="https://469franklin.com/">469 Franklin</a> ·
        Study reference
      </figcaption>
    </figure>
  );
}

function Release() {
  const [selected, setSelected] = useState(0);
  const item = releases[selected] ?? releases[0];
  return (
    <>
      <section className={styles["opening"]}>
        <p className={styles["eyebrow"]}>Buffalo Projects · A new chapter</p>
        <h1>
          More can
          <br />
          happen here.
        </h1>
        <div className={styles["openingFoot"]}>
          <span>
            Built in Buffalo.
            <br />
            For what comes next.
          </span>
          <p>
            New places to make something. More control over what you offer. More
            room for your own work.
          </p>
          <a href="#release-index">Explore the release ↓</a>
        </div>
      </section>
      <section
        id="release-index"
        className={styles["releaseIndex"]}
        aria-label="Explore the release"
      >
        <div className={styles["indexList"]}>
          <p className={styles["eyebrow"]}>Take a closer look</p>
          {releases.map((entry, index) => (
            <Button
              variant="ghost"
              key={entry.label}
              aria-pressed={index === selected}
              aria-controls="release-detail"
              onClick={() => setSelected(index)}
            >
              <span>
                0{index + 1} / {entry.label}
              </span>
              <strong>{entry.name}</strong>
              <span aria-hidden="true">↗</span>
            </Button>
          ))}
          <p className={styles["continuity"]}>
            Already here for <a href="/jobs">Jobs</a> or{" "}
            <a href="/events">Events</a>? Keep exploring.
          </p>
        </div>
        <article
          id="release-detail"
          className={styles["indexDetail"]}
          aria-live="polite"
        >
          <span className={styles["eyebrow"]}>{item.label}</span>
          {selected === 0 ? (
            <Building />
          ) : (
            <div className={styles["typeObject"]} aria-hidden="true">
              {selected === 1 ? "Yours." : "In progress."}
            </div>
          )}
          <h2>{item.title}</h2>
          <p>{item.detail}</p>
          <a className={styles["textAction"]} href={item.href}>
            {item.action} ↗
          </a>
        </article>
      </section>
    </>
  );
}

function Space() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <section className={styles["spaceOpening"]}>
        <div className={styles["spaceTitle"]}>
          <p className={styles["eyebrow"]}>
            Our initial flagship Space · Allentown
          </p>
          <h1>
            469
            <br />
            Franklin<span aria-hidden="true">.</span>
          </h1>
          <p>
            A place in Buffalo.
            <br />A starting point for what you make.
          </p>
        </div>
        <Building className={styles["building"]} />
        <div className={styles["addressLine"]}>
          <span>
            469 Franklin Street
            <br />
            Buffalo, New York
          </span>
          <span>
            Independently operated
            <br />
            Space details being prepared
          </span>
          <a href="https://469franklin.com/">Visit the operator ↗</a>
        </div>
      </section>
      <section className={styles["spaceThreshold"]}>
        <p className={styles["eyebrow"]}>Before you go</p>
        <div>
          <h2>
            A place should tell you
            <br />
            what’s possible there.
          </h2>
          <p>And what you need to know before showing up.</p>
        </div>
        <div className={styles["access"]}>
          <Button
            variant="outline"
            aria-expanded={open}
            aria-controls="space-access"
            onClick={() => setOpen(!open)}
          >
            Plan a visit <span aria-hidden="true">{open ? "−" : "+"}</span>
          </Button>
          {open && (
            <div id="space-access">
              <h3>Start with the operator.</h3>
              <p>
                Current access and availability come from 469 Franklin. A
                Buffalo Projects working-room date has not been confirmed.
              </p>
              <a href="https://469franklin.com/">Check current information ↗</a>
              <a href="/open-cohort">Register working-room interest ↗</a>
            </div>
          )}
        </div>
      </section>
    </>
  );
}

function Work() {
  const [selected, setSelected] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const item = entries[selected] ?? entries[0];
  return (
    <section className={styles["work"]}>
      <header className={styles["workHeader"]}>
        <span>Your work / Repair guide</span>
        <span>Private · Fictional example</span>
      </header>
      <div className={styles["workTitle"]}>
        <p className={styles["eyebrow"]}>Project</p>
        <h1>
          A little further
          <br />
          than yesterday.
        </h1>
        <p>A guide to fixing something instead of replacing it.</p>
      </div>
      <div className={styles["workBody"]}>
        <div className={styles["entries"]}>
          <p className={styles["eyebrow"]}>The work so far</p>
          {entries.map((entry, index) => (
            <Button
              variant="ghost"
              key={entry.title}
              aria-pressed={selected === index}
              aria-controls="work-document"
              onClick={() => {
                setSelected(index);
                setExpanded(false);
              }}
            >
              <span>{entry.date}</span>
              <strong>{entry.title}</strong>
              <span aria-hidden="true">↗</span>
            </Button>
          ))}
          <a href="/app">Open your actual Projects ↗</a>
        </div>
        <article
          id="work-document"
          className={styles["document"]}
          aria-live="polite"
        >
          <div className={styles["documentMeta"]}>
            <span>{item.kind}</span>
            <span>0{selected + 1}</span>
          </div>
          <h2>{item.body}</h2>
          <p>{item.detail}</p>
          <div className={styles["documentBottom"]}>
            <Button
              variant="outline"
              onClick={() => setExpanded(!expanded)}
              aria-expanded={expanded}
              aria-controls="work-next"
            >
              {expanded ? "Close next step" : "What comes next?"}
            </Button>
            {expanded && (
              <p id="work-next">
                Ask one person to try the guide. Keep their observations beside
                the version they used.
              </p>
            )}
            <span>Only you can see this example.</span>
          </div>
        </article>
      </div>
    </section>
  );
}

export function ReleaseSections() {
  const [section, setSection] = useState<(typeof sections)[number]>("Release");
  return (
    <div className={styles["study"]}>
      <div className={styles["studyBar"]}>
        <div>
          <strong>Sections, in three directions</strong>
          <p>Local design exploration · interactions are examples</p>
        </div>
        <nav aria-label="Section directions">
          {sections.map((name) => (
            <Button
              key={name}
              variant="ghost"
              aria-pressed={section === name}
              onClick={() => setSection(name)}
            >
              {name}
            </Button>
          ))}
        </nav>
      </div>
      {section === "Release" ? (
        <Release />
      ) : section === "Space" ? (
        <Space />
      ) : (
        <Work />
      )}
      <aside className={styles["studyNote"]}>
        <strong>
          {section === "Release"
            ? "An index you can explore."
            : section === "Space"
              ? "The building sets the composition."
              : "The work becomes the page."}
        </strong>
        <p>
          {section === "Release"
            ? "Large type carries the opening. Choosing a release item changes the adjacent evidence and destination. The same interaction can become a compact introduction over the Map."
            : section === "Space"
              ? "The address, source illustration, and operator’s information have distinct places. Visiting unfolds at the point of intent. Operating details here remain unconfirmed."
              : "Notes form a readable sequence. Selecting one gives the actual work space and keeps its context visible. This is a proposed flow using fictional content, not a new saved-work implementation."}
        </p>
        <p>
          Reference:{" "}
          <a href="https://mobbin.com/sites/sections/37214c10-d891-48bc-a46e-6050033671b4">
            Studio Freight’s editorial scale
          </a>
          . Image:{" "}
          <a href="https://469franklin.com/">
            469 Franklin’s source illustration
          </a>
          , retained for local comparison; confirm reuse rights before
          publication.
        </p>
      </aside>
    </div>
  );
}
