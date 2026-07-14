import type { Metadata } from "next";

import { BentoDemos } from "./components/BentoDemos";
import { CatchButtonDemos } from "./components/CatchButtonDemos";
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
  "The Buffalo Projects design system, rendered from its own token source: color roles, typography, radii, motion doctrine, curated profile themes, and the anti-generic blocklist.";

export const metadata: Metadata = {
  title: "Design — Buffalo Projects",
  description: DESCRIPTION,
  openGraph: {
    title: "Design — Buffalo Projects",
    description: DESCRIPTION,
    url: `${SITE_URL}/design`,
    siteName: SITE_NAME,
    type: "website",
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: "Design — Buffalo Projects",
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
        <p className="eyebrow">Design</p>
        <h1 className="mt-3 max-w-[24ch] text-3xl font-semibold leading-tight text-foreground sm:text-4xl">
          The Buffalo Projects design system
        </h1>
        <p className="mt-4 max-w-[62ch] text-sm leading-relaxed text-foreground-secondary">
          How Buffalo Projects looks and moves, documented from the source.
          Every color, scale, and curve on this page is imported from the token
          files that ship the product, so this page cannot say one thing while
          the interface does another.
        </p>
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
        id="catch"
        eyebrow="The send"
        title="CatchButton — the single canonical send control"
      >
        <CatchButtonDemos />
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
