import { RELEVANCE_CATEGORIES } from "@/events/schema";
import { SEARCH_SECTORS, type SearchSector } from "@/map/publicSearch";

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// SEARCH DEMAND TAXONOMY
// A fixed ballot built from the record contracts: one job intent per search
// sector, one event intent per event relevance category, plus places, making
// something, and "unclear". Adding a sector or category adds an intent.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

type EventCategory = (typeof RELEVANCE_CATEGORIES)[number];

export type DemandIntent =
  | `jobs_${SearchSector}`
  | "jobs_any"
  | `events_${EventCategory}`
  | "events_any"
  | "places"
  | "make_something"
  | "unclear";

const SECTOR_LABELS: Record<SearchSector, string> = {
  education: "Education jobs",
  healthcare: "Healthcare jobs",
  public_service: "Government and public service jobs",
  arts_culture: "Arts and culture jobs",
  nonprofit_community: "Nonprofit and community jobs",
  finance_insurance: "Finance and insurance jobs",
  professional_services: "Professional services jobs",
  technology: "Technology jobs",
  manufacturing: "Manufacturing jobs",
  construction_trades: "Construction and skilled trades jobs",
  energy_utilities: "Energy and utilities jobs",
  logistics_transportation: "Logistics and transportation jobs",
  retail_hospitality_food: "Retail, hospitality, and food jobs",
  media: "Media jobs",
  training_apprenticeship: "Training programs and apprenticeships",
};

const EVENT_LABELS: Record<EventCategory, string> = {
  startups: "Founder and startup events",
  "small-business": "Small business events",
  technology: "Technology events and meetups",
  making: "Maker and fabrication events",
  careers: "Career and skills events",
  music: "Concerts and live music",
  "arts-culture": "Arts, theater, and museum events",
  family: "Family and kids events",
  festivals: "Festivals and fairs",
  "food-drink": "Food and drink events",
  "sports-outdoors": "Sports and outdoor events",
  community: "Community and civic events",
  "talks-learning": "Talks, classes, and library programs",
};

/** Label shown in reports, and the meaning Jev reads for each option. */
export const DEMAND_INTENT_LABELS: Record<DemandIntent, string> = {
  // SAFETY: each spread maps every value of its enum to `<prefix>_<value>`.
  ...(Object.fromEntries(
    SEARCH_SECTORS.map((sector) => [`jobs_${sector}`, SECTOR_LABELS[sector]]),
  ) as Record<`jobs_${SearchSector}`, string>),
  jobs_any: "Jobs in no particular field",
  ...(Object.fromEntries(
    RELEVANCE_CATEGORIES.map((category) => [
      `events_${category}`,
      EVENT_LABELS[category],
    ]),
  ) as Record<`events_${EventCategory}`, string>),
  events_any: "Events on no particular topic",
  places: "Places, spaces, or venues",
  make_something: "Help starting, building, or learning something of their own",
  unclear: "Too little to tell what they want",
};

/** Every intent, in ballot order; typed as a non-empty tuple for choices. */
// SAFETY: the keys of a Record<DemandIntent, string> literal are exactly the
// DemandIntent values, and the literal is not empty.
export const DEMAND_INTENTS = Object.keys(DEMAND_INTENT_LABELS) as [
  DemandIntent,
  ...DemandIntent[],
];

/** Words the taxonomy itself names, so demand for them can be reported. */
export const TAXONOMY_WORDS: readonly string[] = Object.values(
  DEMAND_INTENT_LABELS,
).flatMap((label) => label.toLowerCase().split(/[^a-z0-9]+/u));
