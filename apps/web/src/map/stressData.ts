/**
 * Worst-case Map data for development only. `?data=worst|empty|one|huge` on
 * any Map route swaps the field at the client boundary (see `useStressData`),
 * so the real rows, inspector and counts render these records. Production
 * never reads it: `stressDataset` returns null there, and nothing else in this
 * file runs without it. Every name is invented; every URL is example.com or
 * .test. Keep it as the regression set for the Map's rows.
 */
import { defineQueryProjection } from "@buffalo/projection-contracts";

import {
  projectPublicMapFieldItem,
  type PublicMapFieldProjection,
  type PublicMapObjectInspectorProjection,
} from "./projections";
import type { PublicMapItem, PublicMapOpening } from "./types";

import { addDays } from "@/time/buffaloDate";

export const STRESS_DATASETS = ["worst", "empty", "one", "huge"] as const;
export type StressDataset = (typeof STRESS_DATASETS)[number];

/** The dataset `?data=` asks for, or null outside development. */
export function stressDataset(value: string | null): StressDataset | null {
  if (process.env.NODE_ENV === "production" || !value) {
    return null;
  }
  return STRESS_DATASETS.find((dataset) => dataset === value) ?? null;
}

const SOURCE_ID = "stress-source";
const DOWNTOWN = [-78.8784, 42.8864] as const;

function place(index: number, precision: "address" | "area", label: string) {
  const ring = index * 0.75;
  return {
    coordinates: [
      DOWNTOWN[0] + Math.cos(ring) * 0.02 * (1 + (index % 5)),
      DOWNTOWN[1] + Math.sin(ring) * 0.015 * (1 + (index % 5)),
    ] as const,
    precision,
    label,
    provider: "curated-area" as const,
    confidence: 1,
    verifiedAt: "2026-11-01",
  };
}

const NO_ATTRIBUTES: PublicMapOpening["attributes"] = {
  workMode: null,
  degree: null,
  seniority: null,
};

function opening(
  employer: string,
  index: number,
  title: string,
  extra: Partial<PublicMapOpening> = {},
): PublicMapOpening {
  return {
    id: `stress-opening-${employer}-${index}`,
    title,
    description: null,
    detailPath: `/jobs/stress-${index}`,
    sourceUrl: "https://example.com/careers",
    locationLabel: "Buffalo, NY",
    compensation: null,
    deadline: null,
    freshnessLabel: "Checked today",
    sector: "Technology",
    workMode: "On-site",
    employmentType: "Full-time",
    annualMinimumPay: null,
    attributes: NO_ATTRIBUTES,
    builderFit: null,
    skills: [],
    ...extra,
  };
}

const LONG_TITLE =
  "Senior Product Design Engineer, Platform Infrastructure — Clinical Informatics (Hybrid, Nights/Weekends Rotation)";
const LONG_SUMMARY = Array.from(
  { length: 14 },
  () =>
    "Join a team building tools that clinicians use every shift; the posting lists responsibilities, requirements, benefits and a long equal-opportunity statement copied in full from the employer's page.",
).join(" ");

function employer(
  index: number,
  title: string,
  openings: readonly PublicMapOpening[],
  extra: Partial<PublicMapItem> = {},
): PublicMapItem {
  return {
    id: `stress-org-${index}`,
    kind: "job",
    objectType: "organization",
    organizationPath: `/organizations/stress-${index}`,
    title,
    organization: title,
    summary: `${title} has ${openings.length} current openings.`,
    locationLabel: "Buffalo, NY",
    facts: ["Technology", "Buffalo, NY"],
    sourceName: "Employer careers page",
    sourceUrl: "https://example.com/careers",
    detailPath: `/organizations/stress-${index}`,
    image: null,
    markerImage: null,
    date: null,
    freshnessLabel: "Checked today",
    geometry: place(index, "address", "Buffalo, NY"),
    openings,
    ...extra,
  };
}

function event(
  index: number,
  title: string,
  timing: PublicMapItem["eventTiming"] | undefined,
  extra: Partial<PublicMapItem> = {},
): PublicMapItem {
  const item: PublicMapItem = {
    id: `stress-event-${index}`,
    kind: "event",
    objectType: "event",
    title,
    organization: "Hosted by Buffalo Builders Collective",
    summary: "A public evening for people making things in Buffalo.",
    locationLabel: "Downtown Buffalo",
    facts: timing ? [timing.startDate] : [],
    sourceName: "Host calendar",
    sourceUrl: "https://example.com/events/1",
    detailPath: `/events/stress-${index}`,
    image: null,
    markerImage: null,
    date: timing?.startDate ?? null,
    freshnessLabel: "Checked today",
    geometry: place(index + 20, "address", "Downtown Buffalo"),
  };
  if (timing) {
    item.eventTiming = timing;
  }
  return { ...item, ...extra };
}

function buffaloMinutes(now: Date): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    hour: "numeric",
    minute: "numeric",
    hourCycle: "h23",
  }).formatToParts(now);
  const read = (type: string) =>
    Number(parts.find((part) => part.type === type)?.value ?? 0);
  return read("hour") * 60 + read("minute");
}

/** One record per failure, spread across the first screen of rows. */
function worstItems(today: string, now: Date): PublicMapItem[] {
  const minutes = buffaloMinutes(now);
  const openings = (name: string, count: number) =>
    Array.from({ length: count }, (_, index) =>
      opening(
        name,
        index,
        index % 3 === 0 ? LONG_TITLE : `Registered Nurse ${index + 1}`,
        {
          compensation:
            index % 2
              ? "$38.50 - $52.75 per hour plus shift differential"
              : null,
          alwaysHiring: index > count - 3,
        },
      ),
    );
  return [
    employer(
      1,
      "Aleksandra Wiśniewska-Kowalczyk Architektur & Landschaftsplanung, Buffalo Niagara Office",
      openings("long", 48),
      {
        markerImage: {
          src: "/marks/stress-missing-logo.png",
          alt: "",
          sourceUrl: null,
        },
        locationLabel:
          "Suite 1200, 2875 Union Road, Cheektowaga-Sloan-Depew Industrial Park, NY 14227-1234",
        summary: LONG_SUMMARY,
        sources: Array.from({ length: 12 }, (_, index) => ({
          id: `stress-source-${index}`,
          name:
            index === 0
              ? "bartholomew.fitzgerald@northwind-industries-holdings.example.com"
              : `Regional Workforce Board listing ${index + 1}`,
          url:
            index % 2
              ? "https://example.com/workspaces/acme/projects/q3-launch/docs/9f8e7d6c5b4a?tab=comments&filter=unresolved"
              : null,
        })),
      },
    ),
    employer(2, "Jo", [opening("jo", 0, "J")], {
      locationLabel: "Western New York",
      geometry: place(2, "area", "Western New York"),
    }),
    employer(3, "🦊 Fox & Hound Digital", openings("fox", 3)),
    employer(
      4,
      "Benachrichtigungseinstellungenverwaltungsgesellschaft",
      openings("de", 2),
      {
        markerImage: { src: "/places/buffalo.jpg", alt: "", sourceUrl: null },
        locationLabel:
          "https://example.com/careers/locations/buffalo-niagara-medical-campus",
      },
    ),
    employer(5, "Đặng Thị Ngọc Hân Pharmacy", openings("vi", 1)),
    employer(6, "王秀英科技", openings("zh", 7)),
    employer(7, "<script>alert(1)</script> &amp; **Sons**", openings("esc", 2)),
    employer(8, "  dana   lee  ", openings("space", 1284)),
    event(
      1,
      "Buffalo Niagara Startup Founders, Engineers & Designers Quarterly Pitch Night + Demo Showcase (Hybrid: In-Person at the Tech Hub / Livestream)",
      {
        startDate: today,
        endDate: today,
        startMinutes: Math.max(0, minutes - 30),
        endMinutes: Math.min(24 * 60 - 1, minutes + 90),
      },
      {
        organization:
          "Hosted by Christopher Alexander Montgomery III and the Western New York Regional Entrepreneurship Consortium",
        image: { src: "/places/buffalo.jpg", alt: "Panorama", sourceUrl: null },
        markerImage: { src: "/places/buffalo.jpg", alt: "", sourceUrl: null },
        space: {
          slug: "stress",
          name: "Paramètres de confidentialité et de sécurité Innovation Space",
          status: "planned",
          statusLabel: "Planned Space",
          href: "/spaces",
        },
      },
    ),
    event(
      2,
      "👩🏽‍💻 Women Who Code: Office Hours",
      {
        startDate: today,
        endDate: today,
        startMinutes: Math.min(24 * 60 - 2, minutes + 45),
        endMinutes: null,
      },
      {
        markerImage: {
          src: "/marks/stress-missing-flyer.jpg",
          alt: "",
          sourceUrl: null,
        },
      },
    ),
    event(3, "نور الهدى عبد الرحمن: ورشة الخط العربي", {
      startDate: addDays(today, 1),
      endDate: addDays(today, 1),
      startMinutes: 18 * 60,
      endMinutes: 20 * 60,
    }),
    event(4, "J", undefined, { organization: "J", locationLabel: "" }),
    event(5, "Seán O'Brien-Ó Súilleabháin Trio — Winter Residency", {
      startDate: addDays(today, -10),
      endDate: addDays(today, 40),
      startMinutes: 19 * 60 + 30,
      endMinutes: null,
    }),
    event(6, "Line one\nLine two of a pasted title", {
      startDate: addDays(today, 3),
      endDate: addDays(today, 3),
      startMinutes: null,
      endMinutes: null,
    }),
  ];
}

function hugeItems(today: string): PublicMapItem[] {
  return Array.from({ length: 1200 }, (_, index) =>
    index % 2
      ? employer(100 + index, `Employer ${index.toLocaleString("en-US")}`, [
          opening(`huge-${index}`, 0, "Associate"),
        ])
      : event(100 + index, `Event ${index.toLocaleString("en-US")}`, {
          startDate: addDays(today, index % 30),
          endDate: addDays(today, index % 30),
          startMinutes: 18 * 60,
          endMinutes: null,
        }),
  );
}

function itemsFor(dataset: StressDataset, today: string, now: Date) {
  if (dataset === "empty") {
    return [];
  }
  if (dataset === "huge") {
    return hugeItems(today);
  }
  const worst = worstItems(today, now);
  if (dataset === "one") {
    // Every count at exactly one: one employer with one opening, one event.
    return [
      employer(2, "Jo", [opening("one", 0, "Line Cook")]),
      worst.find((item) => item.kind === "event")!,
    ];
  }
  return worst;
}

const cache = new Map<string, readonly PublicMapItem[]>();

function stressItems(dataset: StressDataset, today: string) {
  const key = `${dataset}:${today}`;
  let items = cache.get(key);
  if (!items) {
    items = itemsFor(dataset, today, new Date());
    cache.set(key, items);
  }
  return items;
}

export function stressField(
  base: PublicMapFieldProjection,
  dataset: StressDataset,
): PublicMapFieldProjection {
  const items = stressItems(dataset, base.data.asOf).map(
    projectPublicMapFieldItem,
  );
  return {
    ...base,
    evidence: [{ sourceId: SOURCE_ID, observedAt: base.generatedAt }],
    data: {
      ...base.data,
      counts: {
        jobs: items.reduce(
          (total, item) => total + (item.kind === "job" ? item.recordCount : 0),
          0,
        ),
        events: items.filter((item) => item.kind === "event").length,
        places: items.filter((item) => item.layers?.includes("place")).length,
      },
      items,
      jobsEvidence: { status: "current", checkedAt: base.generatedAt },
    },
  };
}

export function stressInspector(
  base: PublicMapFieldProjection,
  dataset: StressDataset,
  id: string,
): PublicMapObjectInspectorProjection | null {
  const item = stressItems(dataset, base.data.asOf).find(
    (candidate) => candidate.id === id,
  );
  return item
    ? defineQueryProjection({
        contractVersion: "1.0.0",
        id: "public.object-inspector",
        kind: "object-inspector",
        version: "1.0.0",
        generatedAt: base.generatedAt,
        scope: { kind: "public" },
        evidence: [{ sourceId: SOURCE_ID, observedAt: base.generatedAt }],
        data: { item },
      })
    : null;
}
