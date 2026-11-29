"use client";

import { useState } from "react";

import "@/tokens/profileInstrument.css";

import {
  DetailEvent,
  DetailFeed,
  DetailHead,
  DetailPage,
  DetailProperties,
  DetailProperty,
  DetailRow,
  DetailRows,
  DetailSection,
  DetailWord,
} from "@/components/patterns/Detail";
import { Button } from "@/components/ui/Button";

/**
 * One project read as a detail view. The way-back link needs no Next router
 * here: Link renders a plain anchor without it.
 */
function Detail() {
  const [open, setOpen] = useState(true);

  return (
    <div data-instrument="">
      <DetailPage
        trail={[
          { label: "Builders", href: "/builders" },
          { label: "Maya Okafor", href: "/b/maya" },
          { label: "Trailhead Ride Share" },
        ]}
        actions={
          <Button variant="secondary" size="sm">
            Share
          </Button>
        }
        side={
          <>
            <DetailProperties title="Properties">
              <DetailProperty label="Stage">
                <DetailWord tone="live">Live</DetailWord>
              </DetailProperty>
              <DetailProperty label="Checks">
                <DetailWord tone="good">3 passed</DetailWord>
              </DetailProperty>
              <DetailProperty label="Last checked">
                <DetailWord tone="quiet">Nov 26</DetailWord>
              </DetailProperty>
              <DetailProperty label="Where">
                Buffalo, Erie County
              </DetailProperty>
            </DetailProperties>
          </>
        }
      >
        <DetailHead
          title="Trailhead Ride Share"
          lede="Shared rides to Western New York trailheads, for people without a car."
        />
        <DetailSection id="work" title="Work" count={4}>
          <DetailRows>
            <DetailRow
              state="done"
              title="Launched the Chautauqua route"
              meta="Oct 14"
            />
            <DetailRow
              state="open"
              title="Add Letchworth weekend pickup"
              meta="Next step"
              onToggle={() => setOpen((current) => !current)}
              open={open}
              controls="letchworth-body"
            >
              Drivers confirmed for two Saturdays; waiting on a parking permit.
            </DetailRow>
            <DetailRow
              state="ended"
              title="Paid shuttle pilot"
              meta="Ended Sep 2"
            />
            <DetailRow
              state="plain"
              title="Driver handbook"
              href="/projects/trailhead-ride-share/handbook"
            />
          </DetailRows>
        </DetailSection>
        <DetailSection id="activity" title="Activity">
          <DetailFeed>
            <DetailEvent
              mark="MO"
              line="Logged work: Letchworth pickup plan"
              when="2d"
              note="Two Saturdays confirmed."
            />
            <DetailEvent
              mark="WN"
              line="Source check passed"
              when="1w"
              quote="Route page lists the Chautauqua pickup as running."
            />
          </DetailFeed>
        </DetailSection>
      </DetailPage>
    </div>
  );
}

export default Detail;
