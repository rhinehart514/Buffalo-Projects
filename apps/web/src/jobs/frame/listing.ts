import { z } from "zod";

import { sectorForBusinessCode } from "../finder/sectors";
import type { Sector } from "../schema";

/**
 * One line of one outside list that says an employer is in Western New York.
 * The frame (`link.ts`) joins these into one record per employer.
 */
export const FRAME_LISTS = ["map", "filings", "loans", "licenses"] as const;
export type FrameList = (typeof FRAME_LISTS)[number];

export const ListingSchema = z.object({
  list: z.enum(FRAME_LISTS),
  name: z.string().min(1),
  /** Another name the same line gives: a trade name, a brand, an owner. */
  otherName: z.string().nullish(),
  street: z.string().nullish(),
  city: z.string().nullish(),
  zip: z.string().nullish(),
  /** The website the list gives for it. */
  site: z.string().nullish(),
  /** The North American Industry Classification code, from filings and loans. */
  industryCode: z.string().nullish(),
  /** What the map or the license says it is. */
  kind: z.string().nullish(),
  /** People on payroll as the list counts them; never shown as headcount. */
  people: z.number().nullish(),
});
export type Listing = z.infer<typeof ListingSchema>;

/** Things a map marks that employ no one of their own. */
const NOT_AN_EMPLOYER = new Set(
  `geographic_entities park atm historic_site memorial_site monument kiosk
  ev_charging_station parking private_lodging recreational_trail_or_path
  sport_field sport_court playground dog_park shopping_mall market
  money_transfer_service campus_building street_art sculpture_statue
  public_plaza bridge cemetery apartment condominium sport_league
  psychic_advising farmers_market beach boat_launch`.split(/\s+/u),
);

/** Machines and pickup points inside someone else's store. */
const MACHINE =
  /\b(?:blue rhino|libertyx|bitcoin|coinstar|redbox|ecoatm|key ?me|minute ?key|western union|moneygram|atm|access point|drop box|kiosk|intoxalock|std testing|shred nations|neighborhood dealer|amazon (?:hub|locker))\b/iu;

export function isEmployerPlace(
  name: string,
  kinds: readonly string[],
): boolean {
  return (
    !kinds.some((kind) => NOT_AN_EMPLOYER.has(kind)) && !MACHINE.test(name)
  );
}

/** The first of a map place's kinds that says its industry, narrow to broad. */
const SECTOR_BY_KIND = new Map<string, Sector>([
  ["manufacturer", "manufacturing"],
  ["machine_shop", "manufacturing"],
  ["industrial_facility_or_service", "manufacturing"],
  ["supplier_or_distributor", "logistics_transportation"],
  ["b2b_transportation_and_storage_service", "logistics_transportation"],
  ["shipping_or_delivery_service", "logistics_transportation"],
  ["storage_facility", "logistics_transportation"],
  ["fueling_station", "retail_hospitality_food"],
  ["vehicle_service", "professional_services"],
  ["travel_and_transportation", "logistics_transportation"],
  ["it_service_and_computer_repair", "technology"],
  ["software_development", "technology"],
  ["technical_service", "professional_services"],
  ["media_service", "media"],
  ["financial_service", "finance_insurance"],
  ["home_service", "construction_trades"],
  ["building_or_construction_service", "construction_trades"],
  ["senior_living_facility", "healthcare"],
  ["child_care_and_day_care", "healthcare"],
  ["public_utility", "energy_utilities"],
  ["government_office", "public_service"],
  ["public_safety_service", "public_service"],
  ["library", "public_service"],
  ["community_and_government", "nonprofit_community"],
  ["cultural_and_historic", "nonprofit_community"],
  ["health_care", "healthcare"],
  ["education", "education"],
  ["food_and_drink", "retail_hospitality_food"],
  ["shopping", "retail_hospitality_food"],
  ["lodging", "retail_hospitality_food"],
  ["arts_and_entertainment", "arts_culture"],
  ["sports_and_recreation", "arts_culture"],
  ["agricultural_service", "unknown"],
  ["corporate_or_business_office", "unknown"],
  ["services_and_business", "professional_services"],
  ["lifestyle_services", "professional_services"],
]);

export function listingSector(listing: Listing): Sector {
  if (listing.industryCode) {
    return sectorForBusinessCode(listing.industryCode);
  }
  const kinds = (listing.kind ?? "").split("/").reverse();
  return (
    kinds.map((kind) => SECTOR_BY_KIND.get(kind)).find(Boolean) ?? "unknown"
  );
}
