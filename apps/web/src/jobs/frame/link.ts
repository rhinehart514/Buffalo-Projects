import { filedNames, tellingWords } from "../finder/names";
import type { Sector } from "../schema";

import {
  FRAME_LISTS,
  listingSector,
  type FrameList,
  type Listing,
} from "./listing";

import {
  findWnyMunicipality,
  type WnyCounty,
} from "@/places/wnyMunicipalities";
import { countyOfZip } from "@/places/wnyZips";
import { employerIdentityKey } from "@/publicData/employerNames";

/**
 * Record linkage: many lines about one employer become one record. Two lines
 * are one employer when they share a website of their own, the same name in
 * the same county, or one street address and a telling word of the name. Two
 * with different websites stay two.
 * A chain is one employer with many workplaces.
 */
export interface FrameEmployer {
  id: string;
  name: string;
  /** Every name a list gives it, the most used first. */
  names: string[];
  site: string | null;
  city: string | null;
  zip: string | null;
  /** Its counties, most workplaces first. */
  counties: WnyCounty[];
  sector: Sector;
  /** Addresses in the eight counties, or 1 when no list gives a street. */
  workplaces: number;
  lists: Partial<Record<FrameList, number>>;
  /** The most people any payroll list gives it. Ranks; never published. */
  people: number | null;
}

/** Sites that host other people's pages, and so say nothing of whose it is. */
const SHARED_SITES = new Set(
  `facebook.com instagram.com linktr.ee twitter.com x.com youtube.com
  tiktok.com pinterest.com linkedin.com google.com goo.gl wixsite.com
  weebly.com blogspot.com wordpress.com square.site squareup.com
  godaddysites.com business.site myshopify.com etsy.com ebay.com amazon.com
  yelp.com yellowpages.com groupon.com wikipedia.org airbnb.com vrbo.com
  booking.com hotels.com tripadvisor.com expedia.com doordash.com
  ubereats.com grubhub.com slicelife.com toasttab.com clover.com
  menufy.com beyondmenu.com opentable.com vagaro.com booksy.com
  styleseat.com schedulicity.com fresha.com glossgenius.com
  psychologytoday.com healthgrades.com zocdoc.com webmd.com doximity.com
  vitals.com homesnap.com zillow.com realtor.com trulia.com apartments.com
  hibid.com eventseeker.com eventbrite.com meetup.com mapquest.com
  foursquare.com bbb.org angi.com homeadvisor.com thumbtack.com houzz.com
  carfax.com cars.com nysparks.com legion.org vfw.org umc.org
  hub.biz placeweb.site gofundme.com patreon.com bandcamp.com
  soundcloud.com spotify.com bit.ly linkin.bio jimdo.com webs.com
  tripod.com angelfire.com homestead.com wix.com site123.me
  constantcontact.com ueni.com ueniweb.com negocio.site edan.io
  locallist.com loc8nearme.com poi.place res-menu.com sirved.com
  findagrave.com funeral.com legacy.com tributearchive.com
  remax.com howardhanna.com kw.com coldwellbankerhomes.com
  statefarm.com allstate.com ameripriseadvisors.com edwardjones.com
  farmersagent.com nationwide.com ziplocal.com ny.us ny.gov
  mygym.com dandb.com manta.com yahoo.com aol.com verizon.net
  roadrunner.com hubspot.com mailchimp.com canva.site carrd.co
  about.me strikingly.com webador.com hoobly.com craigslist.org`
    .split(/\s+/u)
    .filter(Boolean),
);

function hostOf(site: string | null | undefined): string | null {
  try {
    return site
      ? new URL(
          /^https?:/iu.test(site) ? site : `https://${site}`,
        ).hostname.toLowerCase()
      : null;
  } catch {
    return null;
  }
}

/**
 * The address that stands for one employer: `careers.moog.com` is `moog.com`.
 * A government or a town keeps its full host, since each office is its own.
 */
export function siteOwner(site: string | null | undefined): string | null {
  const host = hostOf(site)?.replace(/^www\d?\./u, "");
  if (!host) {
    return null;
  }
  const labels = host.split(".");
  if (labels.length < 2 || !/[a-z]/u.test(labels.at(-1)!)) {
    return null;
  }
  const short = labels.slice(-2).join(".");
  if (/(?:\.gov|\.ny\.us)$/u.test(host)) {
    return host === "ny.gov" || host === "usps.gov" ? null : host;
  }
  return SHARED_SITES.has(short) || SHARED_SITES.has(host) ? null : short;
}

export function countyOf(
  place: Pick<Listing, "city" | "zip">,
): WnyCounty | null {
  return (
    countyOfZip(place.zip) ??
    findWnyMunicipality(place.city ?? "")?.county ??
    null
  );
}

const STREET_WORDS = new Set(
  "n s e w north south east west old the state rte route".split(" "),
);

/** "2275 Genesee St., Suite 4" and "2275 GENESEE STREET" are one door. */
export function addressKey(listing: Listing): string | null {
  const match = /^\s*(\d+)[a-z]?(?:-\d+)?\s+(.+)$/iu.exec(listing.street ?? "");
  const word = match?.[2]
    ?.toLowerCase()
    .split(/[^a-z0-9]+/u)
    .find((part) => part && !STREET_WORDS.has(part));
  return match && word && listing.zip
    ? `${match[1]}|${word}|${listing.zip.slice(0, 5)}`
    : null;
}

/** "TIM HORTONS store 914" and "Tim Hortons" are one name. */
export function nameKey(name: string): string {
  return employerIdentityKey(
    name
      .replace(/\s*(?:#|\bno\.?\s?|\bstore\s?#?|\bunit\s?)\d+.*$/iu, "")
      .replace(/['’]/gu, ""),
  )
    .replace(/^the /u, "")
    .replace(/(?: [a-z]){2,}$/u, "");
}

/** "Dental" in one county is many; "Buffalo Medical Group" is one. */
function telling(key: string): boolean {
  return key.length >= 4 && (key.includes(" ") || tellingWords(key).length > 0);
}

/** Two words of its own travel: a filing in Erie, a plant in Niagara. */
function reach(key: string, county: WnyCounty): string {
  return tellingWords(key).length >= 2 ? key : `${county}|${key}`;
}

/** What a site's label usually leaves out: canisius.edu, evansbank.com. */
function labelKeys(key: string): string[] {
  const short = key.replace(
    / (?:university|college|bank|usa|group|companies|corporate|schools?|hospital|services|industries|international)$/u,
    "",
  );
  return [key, short]
    .map((name) => name.replace(/ /gu, ""))
    .filter((label) => label.length >= 5);
}

function find(parents: number[], index: number): number {
  let root = index;
  while (parents[root] !== root) {
    root = parents[root]!;
  }
  for (let at = index; parents[at] !== root; ) {
    const next = parents[at]!;
    parents[at] = root;
    at = next;
  }
  return root;
}

function namesOf(listing: Listing): string[] {
  return [
    ...(listing.list === "map" ? [listing.name] : filedNames(listing.name)),
    // A map's brand is often a make it sells or a neighbor's sign.
    ...(listing.otherName &&
    (listing.list !== "map" ||
      !listing.site ||
      nameOnSite(listing.otherName, siteOwner(listing.site) ?? ""))
      ? [listing.otherName]
      : []),
  ].filter((name) => name.trim());
}

function mostUsed<T>(values: readonly T[]): T[] {
  const counts = new Map<T, number>();
  for (const value of values) {
    counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  return [...counts].sort((a, b) => b[1] - a[1]).map(([value]) => value);
}

function letters(value: string): string {
  return nameKey(value).replace(/ /gu, "");
}

function siteLabel(owner: string): string {
  return owner.split(".")[0]!.replace(/-/gu, "");
}

/** Whether a site's own label carries the name: "moog.com" and "Moog". */
function nameOnSite(name: string, owner: string): boolean {
  const label = siteLabel(owner);
  const written = letters(name);
  return (
    owner !== "" &&
    written.length >= 3 &&
    (label.includes(written) ||
      (label.length >= 4 && written.includes(label)) ||
      tellingWords(name).some((word) => label.includes(word)))
  );
}

/** Sites the map gives to many places that share no name with it. */
function sharedSites(listings: readonly Listing[]): Set<string> {
  const names = new Map<string, Set<string>>();
  for (const listing of listings) {
    const owner = siteOwner(listing.site);
    if (owner) {
      names.set(
        owner,
        (names.get(owner) ?? new Set()).add(nameKey(listing.name)),
      );
    }
  }
  return new Set(
    [...names]
      .filter(
        ([owner, all]) =>
          all.size >= 8 && ![...all].some((name) => nameOnSite(name, owner)),
      )
      .map(([owner]) => owner),
  );
}

/** More addresses than this under one name and site is a map's noise. */
const MAX_AT_ONE_DOOR = 40;

export function linkEmployers(listings: readonly Listing[]): FrameEmployer[] {
  const kept = listings.filter((listing) => countyOf(listing) !== null);
  const parents = kept.map((_, index) => index);
  const shared = sharedSites(kept);
  const owners = kept.map((listing) => {
    const owner = siteOwner(listing.site);
    return owner && !shared.has(owner) ? owner : null;
  });
  /** Joins two lines, unless each side already has a website of its own. */
  const join = (a: number, b: number) => {
    const from = find(parents, a);
    const to = find(parents, b);
    const [left, right] = [owners[from], owners[to]];
    if (from === to || (left && right && left !== right)) {
      return;
    }
    parents[from] = to;
    owners[to] = right ?? left ?? null;
  };
  const bySite = new Map<string, number>();
  const byName = new Map<string, number[]>();
  const doors = new Map<string, number[]>();
  kept.forEach((listing, index) => {
    const owner = owners[index];
    if (owner) {
      join(index, bySite.get(owner) ?? index);
      bySite.set(owner, bySite.get(owner) ?? index);
    }
    const county = countyOf(listing)!;
    for (const key of new Set(namesOf(listing).map(nameKey))) {
      if (telling(key)) {
        const name = reach(key, county);
        byName.set(name, [...(byName.get(name) ?? []), index]);
      }
    }
    const door = addressKey(listing);
    if (door) {
      doors.set(door, [...(doors.get(door) ?? []), index]);
    }
  });
  // A line with no website, whose name spells one we know, is that employer.
  const byLabel = new Map(
    [...bySite].map(([owner, index]) => [siteLabel(owner), index]),
  );
  kept.forEach((listing, index) => {
    if (owners[find(parents, index)]) {
      return;
    }
    const site = namesOf(listing)
      .flatMap((name) => labelKeys(nameKey(name)))
      .map((label) => byLabel.get(label))
      .find((found) => found !== undefined);
    if (site !== undefined) {
      join(index, site);
    }
  });
  // One name in one county. A line with a website speaks for those without.
  for (const members of byName.values()) {
    const first =
      members.find((index) => owners[find(parents, index)]) ?? members[0]!;
    for (const index of members) {
      join(index, first);
    }
  }
  // One door, and a telling word in common: a legal name and a trade name.
  for (const members of doors.values()) {
    if (members.length > MAX_AT_ONE_DOOR) {
      continue;
    }
    const words = members.map(
      (index) =>
        new Set(namesOf(kept[index]!).flatMap((name) => tellingWords(name))),
    );
    for (let a = 0; a < members.length; a += 1) {
      for (let b = a + 1; b < members.length; b += 1) {
        // Two places the map marks apart stay apart.
        const bothMapped =
          kept[members[a]!]!.list === "map" &&
          kept[members[b]!]!.list === "map";
        if (!bothMapped && [...words[a]!].some((word) => words[b]!.has(word))) {
          join(members[a]!, members[b]!);
        }
      }
    }
  }

  const groups = new Map<number, Listing[]>();
  kept.forEach((listing, index) => {
    const root = find(parents, index);
    groups.set(root, [...(groups.get(root) ?? []), listing]);
  });
  const ids = new Map<string, number>();
  return [...groups].map(([root, group]) => {
    const site = owners[root] ?? null;
    const mapped = group.filter((listing) => listing.list === "map");
    const brands = group.flatMap((listing) =>
      listing.list === "map" && listing.otherName ? [listing.otherName] : [],
    );
    const used = mostUsed([
      ...(brands.length * 2 > mapped.length ? brands : []),
      ...(mapped.length > 0 ? mapped : group).map((listing) => listing.name),
    ]);
    // A hospital's site is on every doctor's pin; its own name is on the site.
    const names = site
      ? [
          ...used.filter((name) => nameOnSite(name, site)),
          ...used.filter((name) => !nameOnSite(name, site)),
        ]
      : used;
    const all = [
      ...new Set([...names, ...group.flatMap((listing) => namesOf(listing))]),
    ];
    const sites = mostUsed(
      group.flatMap((listing) =>
        site !== null && siteOwner(listing.site) === site
          ? [`https://${hostOf(listing.site)}/`]
          : [],
      ),
    );
    const sectors = mostUsed(
      group.map(listingSector).filter((sector) => sector !== "unknown"),
    );
    const lists: FrameEmployer["lists"] = {};
    for (const list of FRAME_LISTS) {
      const count = group.filter((listing) => listing.list === list).length;
      if (count > 0) {
        lists[list] = count;
      }
    }
    const people = Math.max(0, ...group.map((listing) => listing.people ?? 0));
    const home = mapped[0] ?? group[0]!;
    const base = `${nameKey(names[0]!).replace(/ /gu, "-").slice(0, 60) || "employer"}-${(home.zip ?? home.city ?? "wny").toLowerCase().replace(/[^a-z0-9]/gu, "")}`;
    const seen = (ids.get(base) ?? 0) + 1;
    ids.set(base, seen);
    return {
      id: seen === 1 ? base : `${base}-${seen}`,
      name: names[0]!,
      names: all.slice(0, 12),
      site: sites[0] ?? null,
      city: home.city ?? null,
      zip: home.zip ?? null,
      counties: mostUsed(group.map((listing) => countyOf(listing)!)),
      sector: sectors[0] ?? "unknown",
      workplaces: Math.max(
        1,
        new Set(group.map(addressKey).filter(Boolean)).size,
      ),
      lists,
      people: people || null,
    };
  });
}
