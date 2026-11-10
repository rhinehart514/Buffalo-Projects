"use client";

import {
  fits,
  homeWall,
  projects,
  record,
  slice,
} from "./profileWorkspaceData";

import { applyMove, linkView, openExchange } from "@/exchanges/core";
import { LinkSheet } from "@/exchanges/ui/LinkSheet";
import { HomeWall } from "@/profile/workspace/HomeWall";
import { ProjectsWorkspace } from "@/profile/workspace/ProjectsWorkspace";
import { FitsSheet, RecordSheet } from "@/profile/workspace/RecordSheets";
import { SliceView } from "@/profile/workspace/SliceView";

const noop = () => Promise.resolve();
const opened = () =>
  Promise.resolve({
    url: "https://buffaloprojects.com/x/3fJ9aQ2mXv7Lk0TzRw4eHs1d",
  });

const agreement = openExchange(
  {
    kind: "agreement",
    subject: "Booking page for the shop",
    with: { kind: "person", name: "Dana Reyes" },
    terms: {
      work: "A booking page customers can use from their phone, live on your domain.",
      amountCents: 150_000,
      payWithinDays: 30,
    },
    sent: true,
  },
  "g1",
  new Date("2026-11-10T15:00:00Z"),
);
const delivered = applyMove(
  applyMove(
    agreement,
    { did: "signed", note: "Dana Reyes" },
    "link",
    new Date("2026-11-11T15:00:00Z"),
  ),
  { did: "delivered" },
  "owner",
  new Date("2026-11-20T15:00:00Z"),
);
const ask = openExchange(
  {
    kind: "ask",
    subject: "Is Controls Engineer still open?",
    with: { kind: "organization", name: "Moog" },
    sent: true,
  },
  "a1",
  new Date("2026-11-10T15:00:00Z"),
);

// The six profile surfaces from board 06, in code. Projects and Inside a
// project are one surface here: the list opens the project in place.
export default {
  "1 Home": (
    <HomeWall model={homeWall} onWants={noop} onOpen={opened} onPapers={noop} />
  ),
  "1 Home, nothing waiting": (
    <HomeWall
      model={{ ...homeWall, questions: [] }}
      onWants={noop}
      onOpen={opened}
    />
  ),
  "1 Home, first visit": (
    <HomeWall
      model={{
        ...homeWall,
        connected: false,
        questions: [],
        waiting: [],
        figures: [
          { caption: "Open to you", value: "0", sub: "Say what you’re after" },
          { caption: "Owed to you", value: "$0" },
          { caption: "Waiting on them", value: "0", sub: "Nothing out" },
          { caption: "Facts that hold", value: "0" },
        ],
        reach: [],
        calendar: { tracks: [], todayIndex: 21, marks: [] },
        open: {
          doors: [],
          lead: "Say what you’re after and this fills in.",
          rows: [],
          nothingFor: null,
          papers: [],
        },
        withAgent: undefined,
        pickUp: undefined,
        wants: {
          chosen: [],
          line: "",
          ask: true,
          prompt: "What are you after?",
        },
        staysTrue: { statement: "Nothing to stand behind yet.", groups: [] },
        groundLine: "Connect GitHub and your projects fill in every night.",
        series: homeWall.series.map(() => 0),
      }}
      onWants={noop}
      onOpen={opened}
    />
  ),
  "7 The other side: asked a question": (
    <LinkSheet view={linkView(ask, "Jacob Rhinehart")} onMove={noop} />
  ),
  "7 The other side: asked to sign": (
    <LinkSheet view={linkView(agreement, "Jacob Rhinehart")} onMove={noop} />
  ),
  "7 The other side: payment due": (
    <LinkSheet view={linkView(delivered, "Jacob Rhinehart")} onMove={noop} />
  ),
  "2 Projects, opening in place": <ProjectsWorkspace model={projects} />,
  "4 Your record": <RecordSheet model={record} />,
  "5 What fits": <FitsSheet model={fits} />,
  "6 The slice a reader opens": <SliceView model={slice} />,
};
