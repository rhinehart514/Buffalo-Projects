import type { Metadata } from "next";
import { JetBrains_Mono } from "next/font/google";
import type { CSSProperties } from "react";

import {
  FieldBackground,
  PileBackground,
  TrailsBackground,
} from "./Backgrounds";
import styles from "./BuildSeason.module.css";
import { FilmHero } from "./FilmHero";
import { BarSignup, ListSignup } from "./Waitlist";

import { SplitFlap } from "@/components/public/cohort/SplitFlap";
import { cn } from "@/lib/utils";

const mono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-bs-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: { absolute: "Build Season 2027 · Buffalo Projects" },
  description:
    "Paid projects for Western New York builders. Your work is the application. Get on the list; details come in spring.",
  // Quiet until the November 1 announcement: no indexing, no links in.
  robots: { index: false, follow: false },
  openGraph: {
    title: "Build Season 2027",
    description: "Your work is the application.",
    images: [{ url: "/build-season/og.png", width: 1200, height: 630 }],
  },
};

interface Applicant {
  name: string;
  role: string;
  experience: readonly [readonly [string, string], readonly [string, string]];
  skills: string;
  status: string;
  applied: string;
}

const APPLICANTS: readonly Applicant[] = [
  {
    name: "Daniel Ruiz",
    role: "Data Analyst Intern",
    experience: [
      [
        "Research assistant · Buffalo State",
        "Mapped 12 years of Lake Erie water data",
      ],
      ["Shift lead, Wegmans · 2024–now", "Trained 9 new hires on inventory"],
    ],
    skills: "Excel, R, Tableau, SQL",
    status: "AUTO-REJECTED",
    applied: "Applied 63 days ago",
  },
  {
    name: "Maya Okafor",
    role: "Software Engineering Intern",
    experience: [
      ["Teaching assistant, CSE 115 · UB", "Built a Q&A bot 300 students used"],
      [
        "Intern, Rich Products · Summer '26",
        "Cleaned 40k product records in Python",
      ],
    ],
    skills: "Python, SQL, React, Figma",
    status: "NO RESPONSE",
    applied: "Applied 41 days ago",
  },
  {
    name: "Priya Natarajan",
    role: "Product Design Intern",
    experience: [
      [
        "Designer, UB Hacking · 2025",
        "Rebuilt the sign-up flow, 2x completions",
      ],
      ["Freelance · 3 local restaurants", "Menus, sites and order pages"],
    ],
    skills: "Figma, Framer, HTML, CSS",
    status: "UNDER REVIEW",
    applied: "Applied 18 days ago",
  },
  {
    name: "Tom Kowalski",
    role: "IT Support Intern",
    experience: [
      ["Help desk, Canisius · 2024–now", "Closed 1,100 tickets last year"],
      ["Volunteer, Buffalo library", "Set up 20 public laptops"],
    ],
    skills: "Windows, Jamf, networking",
    status: "POSITION FILLED",
    applied: "Applied 77 days ago",
  },
  {
    name: "Aisha Bello",
    role: "Marketing Intern",
    experience: [
      ["Social lead, BSU · 2025", "Grew the club account to 4k followers"],
      ["Intern, Elmwood boutique", "Ran their first email list"],
    ],
    skills: "Canva, Mailchimp, copywriting",
    status: "NO RESPONSE",
    applied: "Applied 29 days ago",
  },
  {
    name: "Kevin Tran",
    role: "Machine Learning Intern",
    experience: [
      ["Capstone, RIT · 2026", "Trained a model to sort recycling photos"],
      ["Intern, Buffalo startup", "Labeled 8k images for a vision model"],
    ],
    skills: "Python, PyTorch, Docker",
    status: "NOT SELECTED",
    applied: "Applied 52 days ago",
  },
];

/** Where each card in the pile lands: share of the free width, y (px), rotation (deg). */
const PILE: readonly (readonly [number, number, number])[] = [
  [0.06, 40, -9],
  [0.45, 10, 4],
  [0.85, 60, -3],
  [0.23, 250, 7],
  [0.64, 230, -6],
  [1, 300, 10],
];

function ApplicationCard({ applicant }: { applicant: Applicant }) {
  return (
    <article
      className={styles["application"]}
      aria-label={`${applicant.name}'s application`}
    >
      <div className={styles["appBody"]}>
        <header className={styles["appHead"]}>
          <h3>{applicant.name}</h3>
          <p>{applicant.role}</p>
        </header>
        <section className={styles["appGroup"]}>
          <h4>Experience</h4>
          {applicant.experience.map(([title, detail]) => (
            <div key={title} className={styles["appEntry"]}>
              <p>{title}</p>
              <p>{detail}</p>
            </div>
          ))}
        </section>
        <section className={styles["appGroup"]}>
          <h4>Skills</h4>
          <p className={styles["appSkills"]}>{applicant.skills}</p>
        </section>
      </div>
      <footer className={styles["appStatus"]}>
        <span className={styles["tag"]}>{applicant.status}</span>
        <span>{applicant.applied}</span>
      </footer>
    </article>
  );
}

function ProjectCard() {
  return (
    <article className={styles["project"]} aria-label="Example project">
      <div className={styles["projectTop"]}>
        <p className={styles["projectOrg"]}>A BUFFALO FOOD PANTRY</p>
        <h3>Volunteer sign-up that writes to their sheet</h3>
      </div>
      <div className={styles["projectBottom"]}>
        <div className={styles["projectPrice"]}>
          <span>$400</span>
          <span className={styles["chip"]}>EXAMPLE</span>
        </div>
        <p className={styles["projectMeta"]}>1 WEEK · PAID IN 7 DAYS</p>
      </div>
    </article>
  );
}

export default function BuildSeasonPage() {
  const front = APPLICANTS[1];
  return (
    <div className={cn(styles["page"], mono.variable)}>
      <section className={styles["hero"]}>
        <FilmHero />
        <div className={styles["heroCopy"]}>
          <h1>Build Season 2027: your work is the application.</h1>
          <p>
            A pile of 109 applications flips over into paid projects, the rest
            burn, and a rocket made of real work launches. The waitlist opens
            November 1.
          </p>
        </div>
        <div className={styles["bar"]}>
          <div className={styles["opens"]}>
            <span className={styles["label"]}>Waitlist opens</span>
            <span className="sr-only">November 1</span>
            <SplitFlap text="NOV 01" className={styles["flapsSmall"]} />
          </div>
          <BarSignup />
        </div>
      </section>

      <section className={styles["pile"]} aria-labelledby="pile-heading">
        <PileBackground />
        <div className={styles["pileInner"]}>
          <div className={styles["pileCopy"]}>
            <span className="sr-only">109</span>
            <SplitFlap text="109" className={styles["flapsCount"]} />
            <h2 id="pile-heading">
              applicants for the average internship on Handshake in 2025.
            </h2>
            <p>
              Up from 62 the year before. You tailor the résumé, write the cover
              letter, then type your work history into a portal that already has
              your résumé.
            </p>
            <p className={styles["source"]}>
              Source: Handshake data, reported in{" "}
              <a
                href="https://washingtonmonthly.com/2026/08/27/internship-apocalypse-ai-summer-jobs/"
                rel="noreferrer"
                target="_blank"
              >
                Washington Monthly
              </a>
              , August 2026.
            </p>
          </div>
          <div
            className={styles["pileCards"]}
            aria-label="Six example applications"
          >
            {APPLICANTS.map((applicant, index) => {
              const [x, y, r] = PILE[index] ?? [0, 0, 0];
              return (
                <div
                  key={applicant.name}
                  className={styles["pileCard"]}
                  style={
                    {
                      "--x": x,
                      "--y": `${y}px`,
                      "--r": `${r}deg`,
                    } as CSSProperties
                  }
                >
                  <ApplicationCard applicant={applicant} />
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section className={styles["flip"]} aria-labelledby="flip-heading">
        <FieldBackground />
        <div className={styles["flipInner"]}>
          <h2 id="flip-heading">Your work is the application.</h2>
          <p className={styles["flipSub"]}>
            Turn the application over. On the back is a real project from a
            Western New York organization, with a price and a deadline.
          </p>
          <div className={styles["pair"]}>
            {front ? <ApplicationCard applicant={front} /> : null}
            <ProjectCard />
          </div>
          <p className={styles["note"]}>
            Example cards. Real projects, pay and dates come in spring.
          </p>
        </div>
      </section>

      <section
        id="list"
        className={styles["list"]}
        aria-labelledby="list-heading"
      >
        <TrailsBackground />
        <div className={styles["listInner"]}>
          <h2 id="list-heading" className={styles["label"]}>
            Waitlist opens
          </h2>
          <span className="sr-only">November 1</span>
          <SplitFlap text="NOVEMBER 01" className={styles["flapsDate"]} />
          <p className={styles["listLine"]}>
            Projects, pay and dates come in spring. Join now and you hear first.
          </p>
          <ListSignup />
        </div>
      </section>
    </div>
  );
}
