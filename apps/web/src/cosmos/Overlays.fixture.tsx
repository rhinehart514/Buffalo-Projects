"use client";

import { useRef, useState } from "react";

import { FixtureSection, Screen } from "./FixtureSection";

import { FLOAT } from "@/components/motion/float";
import { Panel } from "@/components/patterns/Panel";
import { say } from "@/components/patterns/Say/say";
import { SayToaster } from "@/components/patterns/Say/SayToaster";
import { Sheet, sheet } from "@/components/patterns/Sheet";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Tooltip } from "@/components/ui/Tooltip";

const sides = ["top", "right", "bottom", "left"] as const;

function Overlays() {
  const [sheetOpen, setSheetOpen] = useState(false);
  const [lockedOpen, setLockedOpen] = useState(false);
  const [panelOpen, setPanelOpen] = useState(true);
  const first = useRef<HTMLInputElement>(null);

  return (
    <Screen>
      <header>
        <p className="eyebrow-strong">Patterns</p>
        <h1 className="mt-2 text-page font-medium">Overlays and feedback</h1>
      </header>

      <FixtureSection
        title="Tooltip: each side, and disabled"
        note="Hover or focus a button. Each keeps its own aria-label; the tooltip never carries the only name."
      >
        <Tooltip.Provider>
          <div className="flex flex-wrap items-center gap-4">
            {sides.map((side) => (
              <Tooltip
                key={side}
                label={`Save to this device (${side})`}
                side={side}
              >
                <Button
                  variant="secondary"
                  aria-label={`Save, tooltip ${side}`}
                >
                  {side}
                </Button>
              </Tooltip>
            ))}
            <Tooltip label="Never shown" disabled>
              <Button variant="secondary" aria-label="Tooltip disabled">
                Disabled
              </Button>
            </Tooltip>
          </div>
        </Tooltip.Provider>
      </FixtureSection>

      <FixtureSection
        title="Sheet: open, and locked while it saves"
        note="A Sheet mounts inside the nearest [data-instrument] screen, which Screen stands in for. Phones get the drawer."
      >
        <div className="flex flex-wrap items-center gap-4">
          <Button onClick={() => setSheetOpen(true)}>
            What are you making?
          </Button>
          <Button variant="secondary" onClick={() => setLockedOpen(true)}>
            Saving (locked)
          </Button>
          {sheetOpen ? (
            <Sheet
              title="What are you making?"
              initialFocus={first}
              onClose={() => setSheetOpen(false)}
            >
              <form
                className={sheet["composer"]}
                onSubmit={(event) => {
                  event.preventDefault();
                  setSheetOpen(false);
                }}
              >
                <div className={sheet["body"]}>
                  <Input
                    ref={first}
                    aria-label="Project name"
                    defaultValue="Trailhead Ride Share"
                  />
                </div>
                <div className={sheet["foot"]}>
                  <p className={sheet["promise"]}>
                    Saved as a private draft until you publish it.
                  </p>
                  <Button type="submit">Save</Button>
                </div>
              </form>
            </Sheet>
          ) : null}
          {lockedOpen ? (
            <Sheet
              title="Saving your project"
              locked
              onClose={() => setLockedOpen(false)}
            >
              <div className={sheet["body"]}>
                <p>Escape and the close button wait until this finishes.</p>
              </div>
              <div className={sheet["foot"]}>
                <Button
                  variant="secondary"
                  onClick={() => setLockedOpen(false)}
                >
                  Finish
                </Button>
              </div>
            </Sheet>
          ) : null}
        </div>
      </FixtureSection>

      <FixtureSection title="Panel: opened in place, closes on Escape">
        <div className="grid max-w-md gap-4">
          <Button
            variant="secondary"
            onClick={() => setPanelOpen((open) => !open)}
          >
            {panelOpen ? "Close panel" : "Open panel"}
          </Button>
          {panelOpen ? (
            <Panel
              aria-label="Open roles at Moog"
              onEscape={() => setPanelOpen(false)}
              {...FLOAT}
            >
              <p className="text-body">
                Analytics Engineer III, Transportation. Posted by the employer,
                Nov 24.
              </p>
            </Panel>
          ) : null}
        </div>
      </FixtureSection>

      <FixtureSection
        title="Say: the toast look, three tones"
        note="The capsule look is hosted by the profile screen (SayCapsule needs its classes and focus target), so only the corner toast is shown here."
      >
        <div className="flex flex-wrap items-center gap-4">
          <Button
            variant="secondary"
            onClick={() =>
              say({
                look: "toast",
                tone: "done",
                text: "Project saved",
                detail: "Visible to your team only",
                undo: () => undefined,
              })
            }
          >
            Done, with undo
          </Button>
          <Button
            variant="secondary"
            onClick={() =>
              say({
                look: "toast",
                tone: "failed",
                text: "Could not reach the source page",
                keep: true,
                irreversible: true,
              })
            }
          >
            Failed
          </Button>
          <Button
            variant="secondary"
            onClick={() =>
              say({
                look: "toast",
                tone: "note",
                text: "Checked 12 sources",
                action: { label: "Manage", onClick: () => undefined },
                irreversible: true,
              })
            }
          >
            Note, with action
          </Button>
        </div>
      </FixtureSection>
      <SayToaster />
    </Screen>
  );
}

export default Overlays;
