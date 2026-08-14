import type { Metadata } from "next";

import styles from "../DesignLibrary.module.css";

import { BentoDemos } from "./BentoDemos";
import { CommandDemos } from "./CommandDemos";
import { GestureDemos } from "./GestureDemos";
import { InputDemos } from "./InputDemos";
import { JsonTwinDemos } from "./JsonTwinDemos";
import { ListDemos } from "./ListDemos";
import { MotionDemos } from "./MotionDemos";
import { ProductDemos } from "./ProductDemos";
import { RecipeDemos } from "./RecipeDemos";
import { RecordCardDemos } from "./RecordCardDemos";
import { RecordHeroDemos } from "./RecordHeroDemos";
import {
  BlocklistSection,
  ColorSection,
  ComponentInventorySection,
  DocSection,
  NavigationMotionNotes,
  PovSection,
  RadiusSection,
  SourceFootnote,
  SpacingSection,
  ThemesSection,
  TypographySection,
} from "./Sections";
import { SelectionDisclosureDemos } from "./SelectionDisclosureDemos";
import { ShellDemos } from "./ShellDemos";
import { ShellNavDemos } from "./ShellNavDemos";
import { InteractionStateDemos } from "./StateDemos";
import { UtilityDemos } from "./UtilityDemos";

export const revalidate = 300;

const SITE_URL = "https://buffaloprojects.com";
const SITE_NAME = "Buffalo Projects";

const DESCRIPTION =
  "The Buffalo Projects design library, rendered from the tokens and components that ship the product.";

const KIT_SECTIONS = [
  {
    label: "Foundations",
    items: [
      ["color", "Color"],
      ["typography", "Typography"],
      ["radius", "Radius"],
      ["spacing", "Spacing"],
      ["motion", "Motion"],
      ["gestures", "Gestures"],
    ],
  },
  {
    label: "Controls",
    items: [
      ["states", "States"],
      ["inputs", "Inputs"],
      ["recipes", "Registry recipes"],
      ["selection-disclosure", "Selection + disclosure"],
      ["command", "Command"],
    ],
  },
  {
    label: "Content",
    items: [
      ["lists", "Rows + lists"],
      ["record-card", "Record card"],
      ["record-hero", "Record hero"],
      ["json-twin", "JSON twin"],
    ],
  },
  {
    label: "Composition",
    items: [
      ["bento", "Bento"],
      ["product-surfaces", "Product surfaces"],
      ["utility", "Feedback"],
      ["surfaces-shell", "Surfaces"],
      ["shell-nav", "Navigation"],
    ],
  },
  {
    label: "System",
    items: [["components", "Inventory"]],
  },
] as const;

export const metadata: Metadata = {
  title: "Design library — Buffalo Projects",
  description: DESCRIPTION,
  openGraph: {
    title: "Design library — Buffalo Projects",
    description: DESCRIPTION,
    url: `${SITE_URL}/design/components`,
    siteName: SITE_NAME,
    type: "website",
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: "Design library — Buffalo Projects",
    description: DESCRIPTION,
  },
  alternates: {
    canonical: `${SITE_URL}/design/components`,
  },
  robots: {
    index: false,
    follow: false,
  },
};

export default function ComponentInventoryPage() {
  return (
    <div id="top" className={styles["library"]} data-design-library="true">
      <div className={styles["blueRibbon"]}>
        <span>Buffalo Projects</span>
        <a className="focus-blue underline underline-offset-4" href="/design">
          ← Directions lab
        </a>
      </div>

      <div className={styles["libraryShell"]}>
        <aside className={styles["libraryIndex"]}>
          <a className={styles["libraryMark"]} href="#top">
            <span className={styles["markSquare"]} aria-hidden />
            <span>
              <strong>BP/UI</strong>
              <small>Source-linked library</small>
            </span>
          </a>

          <nav
            aria-label="Design library sections"
            className={styles["indexNav"]}
          >
            {KIT_SECTIONS.map((group) => (
              <div key={group.label} className={styles["indexGroup"]}>
                <p>{group.label}</p>
                {group.items.map(([id, label]) => (
                  <a key={id} href={`#${id}`} className="focus-blue">
                    {label}
                  </a>
                ))}
              </div>
            ))}
          </nav>
        </aside>

        <main className={styles["libraryContent"]}>
          <header className={styles["hero"]}>
            <p className="eyebrow">Design library</p>
            <h1>One system. Real components.</h1>
            <p>
              The foundations, controls, product objects, and states that ship
              Buffalo Projects. Geist Sans carries the interface. Warm eggshell
              holds the library; Buffalo blue marks what is active, selected,
              connected, or complete.
            </p>
            <div
              className={styles["heroRules"]}
              aria-label="Library principles"
            >
              <span>Eggshell = field</span>
              <span>Ink = structure</span>
              <span>Blue = state</span>
              <span>Components = source</span>
            </div>
          </header>

          <PovSection />
          <ColorSection />
          <ThemesSection />
          <TypographySection />
          <RadiusSection />
          <SpacingSection />
          <DocSection
            id="motion"
            eyebrow="Motion"
            title="Motion communicates state change"
          >
            <MotionDemos />
            <NavigationMotionNotes />
          </DocSection>
          <DocSection
            id="gestures"
            eyebrow="Gestures"
            title="The four sanctioned gestures"
          >
            <GestureDemos />
          </DocSection>
          <DocSection
            id="states"
            eyebrow="Interaction"
            title="States are the real components"
          >
            <InteractionStateDemos />
          </DocSection>
          <DocSection
            id="command"
            eyebrow="Command"
            title="Keyboard-first command surface"
          >
            <CommandDemos />
          </DocSection>
          <DocSection
            id="json-twin"
            eyebrow="Machine surface"
            title="JsonTwin — the agent-readable record as branded design"
          >
            <JsonTwinDemos />
          </DocSection>
          <DocSection
            id="lists"
            eyebrow="Lists"
            title="One Row engine, two registers"
          >
            <ListDemos />
          </DocSection>
          <DocSection
            id="bento"
            eyebrow="Layout"
            title="Bento — the tile wall the record is arranged on"
          >
            <BentoDemos />
          </DocSection>
          <DocSection
            id="record-card"
            eyebrow="The keystone object"
            title="RecordCard — one project/evidence object, every state"
          >
            <RecordCardDemos />
          </DocSection>
          <DocSection
            id="record-hero"
            eyebrow="The hub header"
            title="RecordHero — the record as one object, identity over counts"
          >
            <RecordHeroDemos />
          </DocSection>
          <DocSection
            id="product-surfaces"
            eyebrow="Product surfaces"
            title="Routing and record-backing components"
          >
            <ProductDemos />
          </DocSection>
          <DocSection
            id="inputs"
            eyebrow="Inputs"
            title="Controls on one h-9 line"
          >
            <InputDemos />
          </DocSection>
          <DocSection
            id="selection-disclosure"
            eyebrow="Selection + disclosure"
            title="Choose, save, inspect, and correct"
          >
            <SelectionDisclosureDemos />
          </DocSection>
          <DocSection
            id="recipes"
            eyebrow="Registry recipes"
            title="Imported structure, Buffalo-owned language"
          >
            <RecipeDemos />
          </DocSection>
          <DocSection
            id="utility"
            eyebrow="Feedback & utility"
            title="Toasts, skeletons, empty states, rails, overlays"
          >
            <UtilityDemos />
          </DocSection>
          <DocSection
            id="surfaces-shell"
            eyebrow="Surfaces & shell"
            title="Card, Surface, the page shell, and floating chrome"
          >
            <ShellDemos />
          </DocSection>
          <DocSection
            id="shell-nav"
            eyebrow="App shell"
            title="Sidebar rail and mobile nav"
          >
            <ShellNavDemos />
          </DocSection>
          <ComponentInventorySection />
          <BlocklistSection />
          <SourceFootnote />
        </main>
      </div>
    </div>
  );
}
