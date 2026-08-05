import type { Metadata } from "next";

import { BentoDemos } from "./components/BentoDemos";
import { CommandDemos } from "./components/CommandDemos";
import { GestureDemos } from "./components/GestureDemos";
import { InputDemos } from "./components/InputDemos";
import { JsonTwinDemos } from "./components/JsonTwinDemos";
import { ListDemos } from "./components/ListDemos";
import { MotionDemos } from "./components/MotionDemos";
import { ProductDemos } from "./components/ProductDemos";
import { RecordCardDemos } from "./components/RecordCardDemos";
import { RecordHeroDemos } from "./components/RecordHeroDemos";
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
} from "./components/Sections";
import { ShellDemos } from "./components/ShellDemos";
import { ShellNavDemos } from "./components/ShellNavDemos";
import { InteractionStateDemos } from "./components/StateDemos";
import { UtilityDemos } from "./components/UtilityDemos";

export const revalidate = 300;

const SITE_URL = "https://buffaloprojects.com";
const SITE_NAME = "Buffalo Projects";

const DESCRIPTION =
  "The Buffalo Projects design kit, rendered from the tokens and components that ship the product.";

const KIT_SECTIONS = [
  ["pov", "Point of view"],
  ["color", "Color"],
  ["typography", "Type"],
  ["states", "States"],
  ["inputs", "Inputs"],
  ["record-card", "Record"],
  ["utility", "Feedback"],
  ["surfaces-shell", "Surfaces"],
  ["components", "Inventory"],
] as const;

export const metadata: Metadata = {
  title: "Design kit — Buffalo Projects",
  description: DESCRIPTION,
  openGraph: {
    title: "Design kit — Buffalo Projects",
    description: DESCRIPTION,
    url: `${SITE_URL}/design`,
    siteName: SITE_NAME,
    type: "website",
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: "Design kit — Buffalo Projects",
    description: DESCRIPTION,
  },
  alternates: {
    canonical: `${SITE_URL}/design`,
  },
  robots: {
    index: false,
    follow: false,
  },
};

export default function DesignPage() {
  return (
    <div className="mx-auto w-full max-w-[1080px] px-4 pb-20 pt-14 sm:px-6">
      <header className="pb-12">
        <p className="eyebrow">Design kit</p>
        <h1 className="mt-3 max-w-[24ch] text-3xl font-semibold leading-tight text-foreground sm:text-4xl">
          The Buffalo Projects interface, from source
        </h1>
        <p className="mt-4 max-w-[62ch] text-sm leading-relaxed text-foreground-secondary">
          The tokens, primitives, product objects, and states that ship the
          product. This page renders the kit directly, so documentation cannot
          drift into a second design system.
        </p>
        <nav
          aria-label="Design kit sections"
          className="mt-8 flex flex-wrap gap-x-5 gap-y-3 border-t border-border pt-4"
        >
          {KIT_SECTIONS.map(([id, label]) => (
            <a
              key={id}
              href={`#${id}`}
              className="focus-blue rounded-sm text-xs font-medium text-foreground-secondary underline-offset-4 transition-colors hover:text-foreground hover:underline"
            >
              {label}
            </a>
          ))}
        </nav>
      </header>

      <PovSection />
      <ColorSection />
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
      <DocSection id="inputs" eyebrow="Inputs" title="Controls on one h-9 line">
        <InputDemos />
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
      <ThemesSection />
      <ComponentInventorySection />
      <BlocklistSection />
      <SourceFootnote />
    </div>
  );
}
