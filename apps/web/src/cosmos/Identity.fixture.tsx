"use client";

import { FixtureSection, Screen } from "./FixtureSection";

import { BuffaloMark } from "@/components/ui/BuffaloMark";
import { CoverImage } from "@/components/ui/CoverImage";
import { Face, type FacePerson } from "@/components/ui/Face";
import { initials } from "@/components/ui/initials";
import { Mark } from "@/components/ui/Mark";
import { OwnPicture } from "@/components/ui/OwnPicture";
import { Thumb } from "@/components/ui/Thumb";

/** The names break-ui throws at faces and marks; see src/map/stressData.ts. */
const WORST_NAMES = [
  "🦊 Fox & Hound Digital",
  "👩🏽‍💻 Priya",
  "  dana   lee  ",
  "Đặng Thị Ngọc Hân",
  "王秀英科技",
  "Christopher Alexander Montgomery III",
] as const;

/** A picture from public/, so nothing here reaches past the Cosmos server. */
const lakePicture = "/landing/buffalo-dusk.png";

const people: readonly FacePerson[] = [
  { name: "Maya Okafor", initials: "MO", photo: null },
  { name: "Tomasz Kowalski", initials: "TK", photo: null },
  { name: "Dana Whitfield", initials: "DW", photo: null },
  { name: "Priya Raman", initials: "PR", photo: lakePicture },
  { name: "Anyone with the link", initials: "", photo: null, anyone: true },
];

const faceSizes = [18, 22, 24, 28, 44, 56, 96] as const;
const brandSizes = ["sm", "md", "lg"] as const;
const agentStates = ["idle", "working", "waiting", "done"] as const;
const thumbSizes = ["row", "tile", "cover"] as const;
const markSizes = ["sm", "md", "lg"] as const;
/** Real logos we hold, from public/: a wordmark and a square icon. */
const wordmark = "/jobs/brands/tapecon-mark.png";

function Identity() {
  return (
    <Screen>
      <header>
        <p className="eyebrow-strong">Primitives</p>
        <h1 className="mt-2 text-page font-medium">People and pictures</h1>
      </header>

      <FixtureSection title="Face: initials, photo and the open link">
        <div className="flex flex-wrap items-center gap-4">
          {people.map((person) => (
            <Face key={person.name} person={person} size={44} />
          ))}
        </div>
      </FixtureSection>

      <FixtureSection title="Face: every size, and live">
        <div className="flex flex-wrap items-center gap-4">
          {faceSizes.map((size) => (
            <Face key={size} person={people[0]!} size={size} />
          ))}
          <Face person={people[0]!} size={44} ring />
        </div>
      </FixtureSection>

      <FixtureSection
        title="BuffaloMark: the brand and every agent"
        note="Traced from the rocket SVG. Working fires the flames in turn; waiting needs a person; done is finished."
      >
        <div className="grid gap-4">
          {brandSizes.map((size) => (
            <div key={size} className="flex flex-wrap items-center gap-4">
              {agentStates.map((state) => (
                <BuffaloMark key={state} size={size} state={state} />
              ))}
              <BuffaloMark size={size} tile={false} />
            </div>
          ))}
        </div>
      </FixtureSection>

      <FixtureSection
        title="Thumb: picture, mark, first letter"
        note="The mark is a data address here; a mark that fails to load falls back to the letter."
      >
        <div className="flex flex-wrap items-end gap-6">
          {thumbSizes.map((size) => (
            <div key={size} className="grid gap-2">
              <Thumb
                readPicture={fetch}
                name="Trailhead Ride Share"
                picture={lakePicture}
                size={size}
              />
              <Thumb
                readPicture={fetch}
                name="Lakeshore Ceramics"
                mark={lakePicture}
                size={size}
              />
              <Thumb readPicture={fetch} name="Elmwood Print Co." size={size} />
            </div>
          ))}
        </div>
      </FixtureSection>

      <FixtureSection
        title="Mark: logo, letters, a logo that fails"
        note="An organization's logo set whole in the well; its two letters when we hold none, or when the logo never loads."
      >
        <div className="flex flex-wrap items-end gap-6">
          {markSizes.map((size) => (
            <div key={size} className="flex items-center gap-2">
              <Mark name="Tapecon" src={wordmark} size={size} />
              <Mark name="Kaleida Health" size={size} />
              <Mark
                name="Rich Products"
                src="/jobs/sources/missing.png"
                size={size}
              />
            </div>
          ))}
        </div>
      </FixtureSection>

      <FixtureSection
        title="Letters for the worst names"
        note="Emoji first, a ZWJ sequence, stray spaces, accents and CJK: whole characters only, never half an emoji."
      >
        <div className="flex flex-wrap items-center gap-3">
          {WORST_NAMES.map((name) => (
            <Face
              key={name}
              person={{ name, initials: initials(name), photo: null }}
              size={44}
            />
          ))}
          {WORST_NAMES.map((name) => (
            <Mark key={name} name={name} />
          ))}
        </div>
      </FixtureSection>

      <FixtureSection
        title="OwnPicture: a picture an owner put up"
        note="Our own /api/ pictures read with a sign-in, so only the open-address case is shown."
      >
        <div className="relative size-24 overflow-hidden rounded-well bg-well">
          <OwnPicture read={fetch} path={lakePicture} alt="Lake Erie at dusk" />
        </div>
      </FixtureSection>

      <FixtureSection
        title="CoverImage: the host's letter, then the picture"
        note="Drawn into the caller's frame. The first frame has no picture; the second draws one."
      >
        <div className="flex flex-wrap items-center gap-4">
          <div className="relative flex size-24 items-center justify-center overflow-hidden rounded-well bg-well">
            <CoverImage host="Buffalo Niagara Makers" />
          </div>
          <div className="relative flex size-24 items-center justify-center overflow-hidden rounded-well bg-well">
            <CoverImage host="Buffalo Niagara Makers" src={lakePicture} />
          </div>
        </div>
      </FixtureSection>
    </Screen>
  );
}

export default Identity;
