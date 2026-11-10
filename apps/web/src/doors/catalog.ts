import type { PaperKind } from "@/papers/contracts";
import type { WantKind } from "@/wants/contracts";

/**
 * Doors: things in Buffalo that are open to a person, each stated only as far
 * as its source states it. Every door names the page it was read from and the
 * day Buffalo Projects read it. A door whose source has not been re-read in
 * `DOOR_STALE_DAYS` is shown as old, and its figure is withheld.
 *
 * To add a door: open the source, quote it, and record the day. Never add a
 * figure from memory, a search result or a secondary write-up.
 */

export interface DoorSource {
  /** Who publishes it, in the words to show. */
  readonly name: string;
  readonly url: string;
  /** The day Buffalo Projects opened the page and read this. */
  readonly readOn: string;
}

export interface Door {
  readonly id: string;
  /** The buyer or body behind the door, short enough to label a chart. */
  readonly who: string;
  /** The source's ceiling in whole dollars, when it is a dollar amount. */
  readonly ceilingUsd?: number;
  /** One sentence, no larger than the source's own claim. */
  readonly says: string;
  /** The figure the source gives, in its own terms. */
  readonly worth: string;
  readonly source: DoorSource;
  /** Who this is for. A door shows to people after any of these. */
  readonly wants: readonly WantKind[];
  /** Papers the door asks for before it opens. */
  readonly needs: readonly PaperKind[];
  /** Where the person goes next. */
  readonly next: { readonly label: string; readonly href: string };
}

export const DOOR_STALE_DAYS = 120;

const READ = "2026-11-10";

export const DOORS: readonly Door[] = [
  {
    id: "ub-quote",
    who: "University at Buffalo",
    ceilingUsd: 50_000,
    says: "The University at Buffalo can buy from you on a quote, with no bid.",
    worth: "Under $50,000",
    source: {
      name: "UB Purchasing",
      url: "https://www.buffalo.edu/administrative-services/managing-procurement/getting-started1/purchasing-dollar-thresholds.html",
      readOn: READ,
    },
    wants: ["clients", "users"],
    needs: ["vendorId", "taxForm", "insurance"],
    next: {
      label: "UB’s thresholds",
      href: "https://www.buffalo.edu/administrative-services/managing-procurement/getting-started1/purchasing-dollar-thresholds.html",
    },
  },
  {
    id: "nys-discretionary",
    who: "State agencies",
    ceilingUsd: 150_000,
    says: "New York State agencies can buy from you without a formal bid.",
    worth: "Up to $150,000",
    source: {
      name: "NYS Comptroller",
      url: "https://www.osc.ny.gov/state-agencies/gfo/chapter-xi/xi2a-thresholds",
      readOn: READ,
    },
    wants: ["clients", "users"],
    needs: ["vendorId", "taxForm", "insurance"],
    next: {
      label: "The state’s thresholds",
      href: "https://www.osc.ny.gov/state-agencies/gfo/chapter-xi/xi2a-thresholds",
    },
  },
  {
    id: "nys-certified",
    who: "State agencies, certified",
    ceilingUsd: 1_500_000,
    says: "Certified as minority-, woman- or service-disabled-veteran-owned, a state agency can award to you without a formal bid.",
    worth: "Up to $1,500,000",
    source: {
      name: "NYS Comptroller",
      url: "https://www.osc.ny.gov/state-agencies/gfo/chapter-xi/xi2a-thresholds",
      readOn: READ,
    },
    wants: ["clients"],
    needs: ["vendorId", "taxForm", "insurance", "certification"],
    next: {
      label: "What certification asks for",
      href: "https://esd.ny.gov/nys-mwbe-certification-documentation-requirements-corporations",
    },
  },
  {
    id: "erie-quotes",
    who: "Erie County",
    ceilingUsd: 20_000,
    says: "Erie County buys on informal quotes, from vendors on its list.",
    worth: "Under $20,000",
    source: {
      name: "Erie County Purchasing",
      url: "https://www3.erie.gov/purchasing/our-process",
      readOn: READ,
    },
    wants: ["clients", "users"],
    needs: ["countyVendorList"],
    next: {
      label: "The County’s process",
      href: "https://www3.erie.gov/purchasing/our-process",
    },
  },
  {
    id: "freelance-contract",
    who: "New York law",
    says: "New York requires a written contract for freelance work, and payment within 30 days of finishing when the contract sets no date.",
    worth: "30 days",
    source: {
      name: "NY General Business Law §1411–1412",
      url: "https://www.nysenate.gov/legislation/laws/GBS/1411",
      readOn: READ,
    },
    wants: ["clients"],
    needs: [],
    next: {
      label: "The state’s model contract",
      href: "https://dol.ny.gov/freelance-worker-agreement",
    },
  },
  {
    id: "wage-reimbursement",
    who: "Workforce Buffalo",
    says: "An employer who hires you and trains you on the job can be reimbursed for part of your wages.",
    worth: "Up to 50%",
    source: {
      name: "Workforce Buffalo",
      url: "https://workforcebuffalo.org/business-services/employer-services",
      readOn: READ,
    },
    wants: ["job"],
    needs: [],
    next: {
      label: "Workforce Buffalo",
      href: "https://workforcebuffalo.org/business-services/employer-services",
    },
  },
  {
    id: "suny-erie-free",
    who: "SUNY Erie",
    says: "SUNY Erie covers tuition, fees, books and supplies in high-demand fields for New York residents aged 25 to 55, after other aid.",
    worth: "Tuition covered",
    source: {
      name: "SUNY Erie",
      url: "https://www.ecc.edu/freecc",
      readOn: READ,
    },
    wants: ["skill"],
    needs: [],
    next: { label: "SUNY Erie’s page", href: "https://www.ecc.edu/freecc" },
  },
];
