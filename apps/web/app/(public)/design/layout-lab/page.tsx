import type { Metadata } from "next";
import Link from "next/link";

import styles from "./LayoutLab.module.css";

import { BuffaloProjectsMark } from "@/components/public/BuffaloProjectsMark";

export const metadata: Metadata = {
  title: "Layout transition studies — Buffalo Projects",
  description:
    "Four interface propositions organized by user transition and a falsifiable design question.",
  robots: { index: false, follow: false },
};

const transitions = [
  {
    href: "/design/layout-lab/living-score?view=return",
    transition: "Return to owned work",
    composition: "Change → consequence → one current move",
    question:
      "Can a return surface restore momentum without becoming a dashboard or activity feed?",
  },
  {
    href: "/design/layout-lab/object-theater?view=handoff",
    transition: "Cross an authority boundary",
    composition: "Visible origin → exact grant → protected destination",
    question:
      "Can sign-in explain what authority is requested before identity is collected?",
  },
  {
    href: "/design/layout-lab/object-theater?view=organization",
    transition: "Read a public record",
    composition: "Claim + source + observation + boundary",
    question:
      "Does attaching evidence to each claim prevent inferred authority and false certainty?",
  },
  {
    href: "/design/layout-lab/city-field?view=event",
    transition: "Decide whether to attend",
    composition: "Occurrence → place → host-owned continuation",
    question:
      "Should an Event's time structure author the page instead of inheriting a generic detail layout?",
  },
] as const;

export default function LayoutLabPage() {
  return (
    <main className={styles["page"]}>
      <header className={styles["header"]}>
        <Link href="/" aria-label="Buffalo Projects">
          <BuffaloProjectsMark className={styles["mark"]} />
        </Link>
        <p>Internal interface study · synthetic content · not product truth</p>
      </header>

      <section className={styles["intro"]}>
        <p>Convergence / four retained propositions</p>
        <h1>Judge the transition.</h1>
        <span>
          These are not layout families. Each link isolates one consequential
          movement and the composition it requires.
        </span>
      </section>

      <ol className={styles["transitions"]}>
        {transitions.map((item, index) => (
          <li key={item.href}>
            <Link href={item.href}>
              <span className={styles["index"]}>
                {String(index + 1).padStart(2, "0")}
              </span>
              <div>
                <h2>{item.transition}</h2>
                <p>{item.composition}</p>
              </div>
              <span className={styles["question"]}>{item.question}</span>
              <span className={styles["arrow"]} aria-hidden="true">
                ↗
              </span>
            </Link>
          </li>
        ))}
      </ol>

      <footer className={styles["footer"]}>
        <p>Shared only where causally necessary</p>
        <span>
          Stable object identity, visible origin, exact destination, authority
          boundary, focus landing, and deterministic return. Navigation,
          geometry, density, and visual register remain route-specific.
        </span>
      </footer>
    </main>
  );
}
