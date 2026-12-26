import type { Sector } from "../schema";

/** The sector a filer's own NAICS code places it in, when it says plainly. */
export function sectorForBusinessCode(code: string | null): Sector {
  const two = code?.slice(0, 2) ?? "";
  const three = code?.slice(0, 3) ?? "";
  const byTwo = new Map<string, Sector>([
    ["22", "energy_utilities"],
    ["23", "construction_trades"],
    ["31", "manufacturing"],
    ["32", "manufacturing"],
    ["33", "manufacturing"],
    ["42", "logistics_transportation"],
    ["44", "retail_hospitality_food"],
    ["45", "retail_hospitality_food"],
    ["48", "logistics_transportation"],
    ["49", "logistics_transportation"],
    ["52", "finance_insurance"],
    ["61", "education"],
    ["62", "healthcare"],
    ["71", "arts_culture"],
    ["72", "retail_hospitality_food"],
    ["92", "public_service"],
  ]);
  if (three === "813") {
    return "nonprofit_community";
  }
  if (
    ["511", "513", "518", "519"].includes(three) ||
    code?.startsWith("5415")
  ) {
    return "technology";
  }
  if (["512", "515", "516", "517"].includes(three)) {
    return "media";
  }
  return (
    byTwo.get(two) ??
    (["53", "54", "55", "56", "81"].includes(two)
      ? "professional_services"
      : "unknown")
  );
}
