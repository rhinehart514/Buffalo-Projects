"use client";

import { FixtureSection, Screen } from "./FixtureSection";

import { AgentFace } from "@/components/ui/AgentFace";
import { CoverImage } from "@/components/ui/CoverImage";
import { Face, type FacePerson } from "@/components/ui/Face";
import { OwnPicture } from "@/components/ui/OwnPicture";
import { Thumb } from "@/components/ui/Thumb";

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
const agentSizes = [18, 20, 24, 28] as const;
const thumbSizes = ["row", "tile", "cover"] as const;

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

      <FixtureSection title="AgentFace: every size, and working">
        <div className="flex flex-wrap items-center gap-4">
          {agentSizes.map((size) => (
            <AgentFace key={size} size={size} />
          ))}
          <AgentFace size={28} working />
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
                name="Trailhead Ride Share"
                picture={lakePicture}
                size={size}
              />
              <Thumb name="Lakeshore Ceramics" mark={lakePicture} size={size} />
              <Thumb name="Elmwood Print Co." size={size} />
            </div>
          ))}
        </div>
      </FixtureSection>

      <FixtureSection
        title="OwnPicture: a picture an owner put up"
        note="Our own /api/ pictures read with a sign-in, so only the open-address case is shown."
      >
        <div className="relative size-24 overflow-hidden rounded-well bg-well">
          <OwnPicture path={lakePicture} alt="Lake Erie at dusk" />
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
