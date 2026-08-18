import type {
  PublicMapGeometry,
  PublicMapItem,
  PublicMapPlacement,
  PublicMapLayer,
  PublicMapView,
} from "./types";

import {
  canonicalOrganizationKey,
  jobOrganizationId,
} from "@/organizations/jobOrganizations";

export interface PublicMapJobInput {
  id: string;
  title: string;
  employer: string;
  location: string | null;
  pay: string | null;
  deadline: string | null;
  applicationUrl: string | null;
  sourceUrl: string | null;
  sourceName: string;
  checkedAt: string;
  detailPath: string;
  image: { localPath: string; alt: string; sourceUrl: string } | null;
  markerImage?: { localPath: string; alt: string; sourceUrl: string } | null;
  employerPath: string;
}

export interface PublicMapEventInput {
  id: string;
  seriesKey?: string;
  name: string;
  host: string;
  venue: string;
  audience: string;
  type: string;
  dateOrCadence: string;
  startDate: string | null;
  upcomingDate?: string | null;
  isRecurring: boolean;
  status: string;
  sourceUrl: string;
  detailPath: string;
  imagePath: string | null;
  imageAlt: string | null;
  imageSourceUrl: string | null;
}

interface PublicMapBuildInput {
  jobs: readonly PublicMapJobInput[];
  events: readonly PublicMapEventInput[];
  today: string;
}

const ALL_LAYERS: PublicMapLayer[] = ["job", "event", "place", "cohort"];

const ADDRESS_POINTS: ReadonlyArray<{
  pattern: RegExp;
  label: string;
  coordinates: readonly [number, number];
  provider?: "openstreetmap-nominatim" | "us-census-geocoder";
  verifiedAt?: string;
}> = [
  {
    pattern: /(?:2|two) fountain plaza|hyatt regency buffalo/i,
    label: "Hyatt Regency Buffalo",
    coordinates: [-78.8733348, 42.8890239],
    provider: "openstreetmap-nominatim",
    verifiedAt: "2026-08-18",
  },
  {
    pattern: /3495 bailey|va western new york healthcare system/i,
    label: "Buffalo VA Medical Center",
    coordinates: [-78.813709942127, 42.953532061216],
    provider: "us-census-geocoder",
    verifiedAt: "2026-08-18",
  },
  {
    pattern: /621 (?:10th|tenth)/i,
    label: "Niagara Falls Memorial Medical Center",
    coordinates: [-79.05035073597, 43.093469486821],
    provider: "us-census-geocoder",
    verifiedAt: "2026-08-18",
  },
  {
    pattern: /359 ganson|buffalo riverworks/i,
    label: "Buffalo RiverWorks",
    coordinates: [-78.873752913728, 42.869840062021],
    provider: "us-census-geocoder",
    verifiedAt: "2026-08-18",
  },
  {
    pattern: /430 park hall/i,
    label: "Park Hall, UB North Campus",
    coordinates: [-78.7879787, 42.9997376],
    provider: "openstreetmap-nominatim",
    verifiedAt: "2026-08-18",
  },
  {
    pattern: /harriman hall/i,
    label: "Harriman Hall, UB South Campus",
    coordinates: [-78.8171969, 42.9535319],
    provider: "openstreetmap-nominatim",
    verifiedAt: "2026-08-18",
  },
  {
    pattern: /knox hall/i,
    label: "Knox Hall, UB North Campus",
    coordinates: [-78.7878876, 43.0010574],
    provider: "openstreetmap-nominatim",
    verifiedAt: "2026-08-18",
  },
  {
    pattern: /capen hall/i,
    label: "Capen Hall, UB North Campus",
    coordinates: [-78.7895453, 43.0010232],
    provider: "openstreetmap-nominatim",
    verifiedAt: "2026-08-18",
  },
  {
    pattern: /1901 main/i,
    label: "Science Hall",
    coordinates: [-78.855897725315, 42.923431970096],
    provider: "us-census-geocoder",
    verifiedAt: "2026-08-18",
  },
  {
    pattern: /130 (?:s\.?|south) elmwood/i,
    label: "130 South Elmwood Avenue",
    coordinates: [-78.879172966025, 42.888611265593],
    provider: "us-census-geocoder",
    verifiedAt: "2026-08-18",
  },
  {
    pattern: /1 fulton/i,
    label: "Seneca Buffalo Creek Casino",
    coordinates: [-78.871392401175, 42.873907209119],
    provider: "us-census-geocoder",
    verifiedAt: "2026-08-18",
  },
  {
    pattern: /310 (?:4th|fourth)/i,
    label: "Seneca Niagara Resort & Casino",
    coordinates: [-79.057811009382, 43.085507697877],
    provider: "us-census-geocoder",
    verifiedAt: "2026-08-18",
  },
  {
    pattern: /100 corporate parkway/i,
    label: "Bonadio Buffalo office",
    coordinates: [-78.7995333, 42.9889499],
    verifiedAt: "2026-08-18",
  },
  {
    pattern: /100 riley/i,
    label: "Bonadio East Aurora office",
    coordinates: [-78.61132723315, 42.770420188135],
    provider: "us-census-geocoder",
    verifiedAt: "2026-08-18",
  },
  {
    pattern: /640 ellicott/i,
    label: "ACV headquarters",
    coordinates: [-78.868646660021, 42.896250727213],
    provider: "us-census-geocoder",
    verifiedAt: "2026-08-18",
  },
  {
    pattern: /6010 (?:n\.?|north) bailey/i,
    label: "ARCA Buffalo office",
    coordinates: [-78.814678539668, 42.994096335281],
    provider: "us-census-geocoder",
    verifiedAt: "2026-08-18",
  },
  {
    pattern: /450 corporate parkway/i,
    label: "Founders Software",
    coordinates: [-78.80126331127, 42.989566879669],
    provider: "us-census-geocoder",
    verifiedAt: "2026-08-18",
  },
  {
    pattern: /199 scott/i,
    label: "Centivo Buffalo office",
    coordinates: [-78.868078260477, 42.875622065081],
    provider: "us-census-geocoder",
    verifiedAt: "2026-08-18",
  },
  {
    pattern: /15 earhart/i,
    label: "15 Earhart Drive",
    coordinates: [-78.714738642922, 42.956223242872],
    provider: "us-census-geocoder",
    verifiedAt: "2026-08-18",
  },
  {
    pattern: /400 forest/i,
    label: "Buffalo Psychiatric Center",
    coordinates: [-78.881264587551, 42.927924816698],
    provider: "us-census-geocoder",
    verifiedAt: "2026-08-18",
  },
  {
    pattern: /2375 (?:s\.?|south) park/i,
    label: "Lactalis Buffalo plant",
    coordinates: [-78.823943518737, 42.834103000251],
    provider: "us-census-geocoder",
    verifiedAt: "2026-08-18",
  },
  {
    pattern: /683 northland/i,
    label: "Northland Workforce Training Center",
    coordinates: [-78.833890711755, 42.918914891245],
    provider: "us-census-geocoder",
    verifiedAt: "2026-08-18",
  },
  {
    pattern: /875 ellicott/i,
    label: "Clinical and Translational Research Center",
    coordinates: [-78.866641304288, 42.901923908508],
    provider: "us-census-geocoder",
    verifiedAt: "2026-08-18",
  },
  {
    pattern: /1740 wehrle/i,
    label: "Northrop Grumman Amherst facility",
    coordinates: [-78.72957579733, 42.956758680285],
    provider: "us-census-geocoder",
    verifiedAt: "2026-08-18",
  },
  {
    pattern: /99 medtech/i,
    label: "GCEDC at Upstate MedTech Park",
    coordinates: [-78.1381436, 43.0141973],
    verifiedAt: "2026-08-18",
  },
  {
    pattern: /11900 walden/i,
    label: "Integer Alden plant",
    coordinates: [-78.545018036792, 42.936520379287],
    provider: "us-census-geocoder",
    verifiedAt: "2026-08-18",
  },
  {
    pattern: /160 delaware road/i,
    label: "Kenmore Branch Library",
    coordinates: [-78.868203189199, 42.966840702025],
    provider: "us-census-geocoder",
    verifiedAt: "2026-08-18",
  },
  {
    pattern: /901 washington/i,
    label: "Roswell Park 901 Washington",
    coordinates: [-78.8688602, 42.8982609],
    verifiedAt: "2026-08-18",
  },
  {
    pattern: /1285 elmwood/i,
    label: "Buffalo AKG Art Museum",
    coordinates: [-78.87690858337, 42.932037815764],
    provider: "us-census-geocoder",
    verifiedAt: "2026-08-18",
  },
  {
    pattern: /3 symphony circle/i,
    label: "Kleinhans Music Hall",
    coordinates: [-78.882576780888, 42.90253355105],
    provider: "us-census-geocoder",
    verifiedAt: "2026-08-18",
  },
  {
    pattern: /1300 elmwood/i,
    label: "Burchfield Penney Art Center",
    coordinates: [-78.877084581894, 42.93340653642],
    provider: "us-census-geocoder",
    verifiedAt: "2026-08-18",
  },
  {
    pattern: /320 porter/i,
    label: "D’Youville University",
    coordinates: [-78.890054959948, 42.902441112171],
    provider: "us-census-geocoder",
    verifiedAt: "2026-08-18",
  },
  {
    pattern: /196 orchard park road/i,
    label: "Ironworkers Local 6 JATC",
    coordinates: [-78.788695014542, 42.838065495626],
    provider: "us-census-geocoder",
    verifiedAt: "2026-08-18",
  },
  {
    pattern: /469 franklin/i,
    label: "469 Franklin Street",
    coordinates: [-78.8722512, 42.8985499],
  },
  {
    pattern: /(?:1|one) (?:west )?seneca|seneca one/i,
    label: "Seneca One",
    coordinates: [-78.8759022, 42.8795322],
  },
  {
    pattern: /745 seneca/i,
    label: "Larkin Square",
    coordinates: [-78.8488993, 42.8760413],
  },
  {
    pattern: /431 elmwood/i,
    label: "431 Elmwood Avenue",
    coordinates: [-78.8768953, 42.908777],
  },
  {
    pattern: /2495 main/i,
    label: "Tri-Main Center",
    coordinates: [-78.8423278, 42.9347287],
  },
  {
    pattern: /125 washington/i,
    label: "125 Washington Street",
    coordinates: [-78.8748023, 42.8775048],
  },
  {
    pattern: /701 ellicott/i,
    label: "701 Ellicott Street",
    coordinates: [-78.8676499, 42.8975889],
  },
  {
    pattern: /589 ellicott/i,
    label: "BNMC Pocket Park",
    coordinates: [-78.8680323, 42.8956772],
  },
  {
    pattern: /955 main/i,
    label: "Jacobs School of Medicine",
    coordinates: [-78.8692391, 42.8997187],
  },
  {
    pattern: /40 fountain plaza/i,
    label: "40 Fountain Plaza",
    coordinates: [-78.8742386, 42.8883398],
  },
  {
    pattern: /701 seneca/i,
    label: "701 Seneca Street",
    coordinates: [-78.8517296, 42.8758604],
  },
  {
    pattern: /225 louisiana/i,
    label: "225 Louisiana Street",
    coordinates: [-78.8656254, 42.8677285],
  },
  {
    pattern: /884 main/i,
    label: "884 Main Street",
    coordinates: [-78.8707638, 42.8979912],
  },
  {
    pattern: /742 delaware/i,
    label: "742 Delaware Avenue",
    coordinates: [-78.8730259, 42.9043722],
  },
  {
    pattern: /874 oliver/i,
    label: "874 Oliver Street",
    coordinates: [-78.8846244, 43.0452515],
  },
  {
    pattern: /bnmc innovation center|640 ellicott/i,
    label: "BNMC Innovation Center",
    coordinates: [-78.867482, 42.900071],
  },
  {
    pattern: /jacobs school of medicine/i,
    label: "Jacobs School of Medicine",
    coordinates: [-78.8692391, 42.8997187],
  },
  {
    pattern: /665 elm/i,
    label: "Roswell Park Main Campus",
    coordinates: [-78.865112715084, 42.897934873695],
    provider: "us-census-geocoder",
    verifiedAt: "2026-08-18",
  },
  {
    pattern: /203 park club/i,
    label: "203 Park Club Lane",
    coordinates: [-78.764973562116, 42.962072112981],
    provider: "us-census-geocoder",
    verifiedAt: "2026-08-18",
  },
  {
    pattern: /100 college parkway/i,
    label: "100 College Parkway",
    coordinates: [-78.724720174779, 42.959090840919],
    provider: "us-census-geocoder",
    verifiedAt: "2026-08-18",
  },
  {
    pattern: /299 cayuga/i,
    label: "299 Cayuga Road",
    coordinates: [-78.744186178681, 42.938209416688],
    provider: "us-census-geocoder",
    verifiedAt: "2026-08-18",
  },
  {
    pattern: /3779 lake shore/i,
    label: "3779 Lake Shore Road",
    coordinates: [-78.851722358356, 42.781081572734],
    provider: "us-census-geocoder",
    verifiedAt: "2026-08-18",
  },
  {
    pattern: /340 delaware/i,
    label: "340 Delaware Avenue",
    coordinates: [-78.875898977305, 42.893626367947],
    provider: "us-census-geocoder",
    verifiedAt: "2026-08-18",
  },
  {
    pattern: /60 (?:e\.?|east) amherst/i,
    label: "60 East Amherst Street",
    coordinates: [-78.83539605792, 42.940269541964],
    provider: "us-census-geocoder",
    verifiedAt: "2026-08-18",
  },
  {
    pattern: /750 portage/i,
    label: "750 Portage Road",
    coordinates: [-79.049726780984, 43.096147472097],
    provider: "us-census-geocoder",
    verifiedAt: "2026-08-18",
  },
  {
    pattern: /10000 wehrle/i,
    label: "10000 Wehrle Drive",
    coordinates: [-78.620032690725, 42.960418136365],
    provider: "us-census-geocoder",
    verifiedAt: "2026-08-18",
  },
  {
    pattern: /121 ellicott/i,
    label: "121 Ellicott Street",
    coordinates: [-78.873140411958, 42.882004732265],
    provider: "us-census-geocoder",
    verifiedAt: "2026-08-18",
  },
  {
    pattern: /6205 main/i,
    label: "SUNY Erie North Campus",
    coordinates: [-78.724430776557, 42.966083141552],
    provider: "us-census-geocoder",
    verifiedAt: "2026-08-18",
  },
  {
    pattern: /50 cobham/i,
    label: "SUNY Erie South Campus",
    coordinates: [-78.769972217068, 42.769904734387],
    provider: "us-census-geocoder",
    verifiedAt: "2026-08-18",
  },
  {
    pattern: /365 dupont/i,
    label: "Holmes Elementary School",
    coordinates: [-78.898831133211, 42.976308534647],
    provider: "us-census-geocoder",
    verifiedAt: "2026-08-18",
  },
  {
    pattern: /350 fries/i,
    label: "Kenmore East High School",
    coordinates: [-78.833196292791, 42.988012422099],
    provider: "us-census-geocoder",
    verifiedAt: "2026-08-18",
  },
  {
    pattern: /155 delaware road/i,
    label: "Kenmore Junior/Senior High School",
    coordinates: [-78.868323005909, 42.966010230293],
    provider: "us-census-geocoder",
    verifiedAt: "2026-08-18",
  },
  {
    pattern: /1 lafayette square/i,
    label: "Buffalo Central Library",
    coordinates: [-78.871789, 42.8854155],
    provider: "openstreetmap-nominatim",
    verifiedAt: "2026-08-18",
  },
  {
    pattern: /334 (?:e\.?|east) utica/i,
    label: "The Exchange at Beverly Gray",
    coordinates: [-78.853239685955, 42.911166818462],
    provider: "us-census-geocoder",
    verifiedAt: "2026-08-18",
  },
  {
    pattern: /79 perry/i,
    label: "BNP at the Cobblestone",
    coordinates: [-78.874187899718, 42.875432801165],
    provider: "us-census-geocoder",
    verifiedAt: "2026-08-18",
  },
  {
    pattern: /1432 niagara/i,
    label: "West Side Bazaar",
    coordinates: [-78.898329282486, 42.923039055789],
    provider: "us-census-geocoder",
    verifiedAt: "2026-08-18",
  },
  {
    pattern: /105 white road/i,
    label: "Davis Hall",
    coordinates: [-78.7873245, 43.0026606],
    provider: "openstreetmap-nominatim",
    verifiedAt: "2026-08-18",
  },
  {
    pattern: /140 lee/i,
    label: "The Powerhouse",
    coordinates: [-78.842975081683, 42.865092133582],
    provider: "us-census-geocoder",
    verifiedAt: "2026-08-18",
  },
  {
    pattern: /646 main/i,
    label: "Shea's Buffalo Theatre",
    coordinates: [-78.872639648637, 42.891322069839],
    provider: "us-census-geocoder",
    verifiedAt: "2026-08-18",
  },
  {
    pattern: /153 franklin/i,
    label: "Buffalo Convention Center",
    coordinates: [-78.876290560047, 42.88681784031],
    provider: "us-census-geocoder",
    verifiedAt: "2026-08-18",
  },
  {
    pattern: /211 mary talbert/i,
    label: "O'Brian Hall",
    coordinates: [-78.7880093, 43.0004037],
    provider: "openstreetmap-nominatim",
    verifiedAt: "2026-08-18",
  },
];

const AREA_POINTS: ReadonlyArray<{
  pattern: RegExp;
  label: string;
  coordinates: readonly [number, number];
}> = [
  {
    pattern: /depew/i,
    label: "Depew area",
    coordinates: [-78.7048, 42.9039],
  },
  {
    pattern: /grand island/i,
    label: "Grand Island area",
    coordinates: [-78.9617, 43.0331],
  },
  {
    pattern: /getzville/i,
    label: "Getzville area",
    coordinates: [-78.7548, 43.0234],
  },
  {
    pattern: /blasdell/i,
    label: "Blasdell area",
    coordinates: [-78.8234, 42.7973],
  },
  {
    pattern: /niagara falls/i,
    label: "Niagara Falls area",
    coordinates: [-79.0377, 43.0962],
  },
  {
    pattern: /north tonawanda/i,
    label: "North Tonawanda area",
    coordinates: [-78.864, 43.0387],
  },
  {
    pattern: /east aurora/i,
    label: "East Aurora area",
    coordinates: [-78.6134, 42.7678],
  },
  {
    pattern: /orchard park/i,
    label: "Orchard Park area",
    coordinates: [-78.7439, 42.7676],
  },
  {
    pattern: /williamsville/i,
    label: "Williamsville area",
    coordinates: [-78.7378, 42.9639],
  },
  {
    pattern: /amherst/i,
    label: "Amherst area",
    coordinates: [-78.7998, 42.9784],
  },
  {
    pattern: /cheektowaga/i,
    label: "Cheektowaga area",
    coordinates: [-78.7548, 42.9034],
  },
  {
    pattern: /lockport/i,
    label: "Lockport area",
    coordinates: [-78.6903, 43.1706],
  },
  {
    pattern: /lewist(?:on|own)/i,
    label: "Lewiston area",
    coordinates: [-79.0359, 43.1726],
  },
  {
    pattern: /lancaster/i,
    label: "Lancaster area",
    coordinates: [-78.6703, 42.9006],
  },
  {
    pattern: /west seneca/i,
    label: "West Seneca area",
    coordinates: [-78.7998, 42.8501],
  },
  {
    pattern: /hamburg/i,
    label: "Hamburg area",
    coordinates: [-78.8295, 42.7159],
  },
  {
    pattern: /batavia/i,
    label: "Batavia area",
    coordinates: [-78.1875, 42.9981],
  },
  {
    pattern: /sanborn/i,
    label: "Sanborn area",
    coordinates: [-78.891524302567, 43.143198525288],
  },
  {
    pattern:
      /ub north campus|capen hall|knox hall|davis hall|o'brian hall|founders plaza/i,
    label: "UB North Campus area",
    coordinates: [-78.789, 43.0008],
  },
  {
    pattern: /ub south campus|harriman hall/i,
    label: "UB South Campus area",
    coordinates: [-78.818, 42.9547],
  },
  {
    pattern: /canisius university/i,
    label: "Canisius University area",
    coordinates: [-78.8511, 42.9251],
  },
  {
    pattern: /buffalo/i,
    label: "Buffalo area",
    coordinates: [-78.8784, 42.8864],
  },
];

function formatCheckedAt(value: string): string {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.valueOf())) {
    return "Source checked";
  }
  return `Checked ${new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(parsed)}`;
}

export function locatePublicPlace(
  value: string | null,
): PublicMapGeometry | null {
  return locatePublicPlaces(value)[0] ?? null;
}

/** Resolve each independently named WNY location without manufacturing one. */
export function locatePublicPlaces(value: string | null): PublicMapGeometry[] {
  if (!value) {
    return [];
  }
  const normalized = value.trim();
  if (!normalized) {
    return [];
  }
  const geometries = new Map<string, PublicMapGeometry>();
  for (const claim of normalized.split(/\s*;\s*/)) {
    const address = ADDRESS_POINTS.find(({ pattern }) => pattern.test(claim));
    if (address) {
      const geometry: PublicMapGeometry = {
        coordinates: address.coordinates,
        precision: "address",
        label: address.label,
        provider: address.provider ?? "openstreetmap-nominatim",
        confidence: 0.98,
        verifiedAt: address.verifiedAt ?? "2026-08-17",
      };
      geometries.set(
        `${geometry.precision}:${geometry.coordinates.join(":")}:${geometry.label}`,
        geometry,
      );
      continue;
    }
    if (/\bremote\b|\bonline\b/i.test(claim)) {
      continue;
    }
    for (const area of AREA_POINTS.filter(({ pattern }) =>
      pattern.test(claim),
    )) {
      const geometry: PublicMapGeometry = {
        coordinates: area.coordinates,
        precision: "area",
        label: area.label,
        provider: "curated-area",
        confidence: 0.72,
        verifiedAt: "2026-08-18",
      };
      geometries.set(
        `${geometry.precision}:${geometry.coordinates.join(":")}:${geometry.label}`,
        geometry,
      );
    }
  }
  return [...geometries.values()];
}

function geometryRank(job: PublicMapJobInput): number {
  const geometry = locateJobPlaces(job)[0];
  if (geometry?.precision === "address") {
    return 2;
  }
  if (geometry?.precision === "area") {
    return 1;
  }
  return 0;
}

export function locateJobPlaces(job: PublicMapJobInput): PublicMapGeometry[] {
  if (/buffalo riverworks/i.test(job.employer)) {
    return locatePublicPlaces("359 Ganson Street, Buffalo, NY 14203");
  }
  if (/niagara falls memorial medical center/i.test(job.employer)) {
    return locatePublicPlaces("621 Tenth Street, Niagara Falls, NY 14302");
  }
  if (/va western new york healthcare system/i.test(job.employer)) {
    return locatePublicPlaces("3495 Bailey Avenue, Buffalo, NY 14215");
  }
  if (/^moog$/i.test(job.employer) && /buffalo/i.test(job.location ?? "")) {
    return locatePublicPlaces("East Aurora, NY");
  }
  if (/d.youville university/i.test(job.employer)) {
    return locatePublicPlaces("320 Porter Avenue, Buffalo, NY 14201");
  }
  if (/shea'?s performing arts center/i.test(job.employer)) {
    return locatePublicPlaces("646 Main Street, Buffalo, NY 14202");
  }
  if (/burchfield penney art center/i.test(job.employer)) {
    return locatePublicPlaces("1300 Elmwood Avenue, Buffalo, NY 14222");
  }
  if (/buffalo philharmonic orchestra/i.test(job.employer)) {
    return locatePublicPlaces("3 Symphony Circle, Buffalo, NY 14201");
  }
  if (/buffalo akg art museum/i.test(job.employer)) {
    return locatePublicPlaces("1285 Elmwood Avenue, Buffalo, NY 14222");
  }
  if (/roswell park/i.test(job.employer)) {
    if (/^901 washington$/i.test(job.location?.trim() ?? "")) {
      return locatePublicPlaces("901 Washington Street, Buffalo, NY 14203");
    }
    if (/buff life sciences/i.test(job.location ?? "")) {
      return locatePublicPlaces("665 Elm Street, Buffalo, NY 14263");
    }
  }
  if (/buffalo & erie county public library/i.test(job.employer)) {
    if (/^central library, buffalo/i.test(job.location ?? "")) {
      return locatePublicPlaces("1 Lafayette Square, Buffalo, NY 14203");
    }
    if (/kenmore branch/i.test(job.location ?? "")) {
      return locatePublicPlaces("160 Delaware Road, Kenmore, NY 14217");
    }
  }
  if (
    /integer holdings|greatbatch/i.test(job.employer) &&
    /alden plant/i.test(job.location ?? "")
  ) {
    return locatePublicPlaces("11900 Walden Avenue, Alden, NY 14004");
  }
  if (
    /northrop grumman/i.test(job.employer) &&
    /new york-buffalo/i.test(job.location ?? "")
  ) {
    return locatePublicPlaces("1740 Wehrle Drive, Williamsville, NY 14221");
  }
  if (/^centivo$/i.test(job.employer) && !/remote/i.test(job.location ?? "")) {
    return locatePublicPlaces("199 Scott Street, Buffalo, NY 14204");
  }
  if (/^peeva$/i.test(job.employer)) {
    return locatePublicPlaces("640 Ellicott Street, Buffalo, NY 14203");
  }
  if (/founders software/i.test(job.employer)) {
    return locatePublicPlaces("450 Corporate Parkway, Amherst, NY 14226");
  }
  if (
    /^arca$/i.test(job.employer) &&
    /^buffalo$/i.test(job.location?.trim() ?? "")
  ) {
    return locatePublicPlaces("6010 North Bailey Avenue, Amherst, NY 14226");
  }
  if (
    /acv auctions/i.test(job.employer) &&
    /^buffalo, ny, usa$/i.test(job.location?.trim() ?? "")
  ) {
    return locatePublicPlaces("640 Ellicott Street, Buffalo, NY 14203");
  }
  if (/bonadio group/i.test(job.employer)) {
    return /east aurora/i.test(job.location ?? "")
      ? locatePublicPlaces("100 Riley Street, East Aurora, NY 14052")
      : locatePublicPlaces("100 Corporate Parkway, Amherst, NY 14226");
  }
  if (
    /seneca buffalo creek casino|seneca gaming corporation/i.test(job.employer)
  ) {
    return /niagara falls/i.test(job.location ?? "")
      ? locatePublicPlaces("310 Fourth Street, Niagara Falls, NY 14303")
      : locatePublicPlaces("1 Fulton Street, Buffalo, NY 14204");
  }
  if (/roswell park/i.test(job.employer)) {
    if (/scott bieler amherst center/i.test(job.location ?? "")) {
      return locatePublicPlaces("203 Park Club Lane, Williamsville, NY 14221");
    }
    if (/^satellites?: amherst center$/i.test(job.location?.trim() ?? "")) {
      return locatePublicPlaces("100 College Parkway, Williamsville, NY 14221");
    }
    if (
      /^(?:hospital|roswell|cell & virus bldg\. \(c&v\)|research studies center \(rsc\)|bieler clinical sciences center \(bcsc\)|basic science bldg\. \(gbsb\)|admin services bldg\. \(asb\)|grace cancer drug cntr \(gcdc\)|north bldg\.|power plant|carlton house|cancer cell center \(ccc\)|medical research complex \(mrc\))$/i.test(
        job.location?.trim() ?? "",
      )
    ) {
      return locatePublicPlaces("665 Elm Street, Buffalo, NY 14263");
    }
  }
  if (/suny erie community college/i.test(job.employer)) {
    if (/city campus/i.test(job.location ?? "")) {
      return locatePublicPlaces("121 Ellicott Street, Buffalo, NY 14203");
    }
    if (/north campus/i.test(job.location ?? "")) {
      return locatePublicPlaces("6205 Main Street, Williamsville, NY 14221");
    }
    if (/south campus/i.test(job.location ?? "")) {
      return locatePublicPlaces("50 Cobham Drive, Orchard Park, NY 14127");
    }
  }
  if (/kenmore-town of tonawanda ufsd/i.test(job.employer)) {
    const places = [
      /holmes elementary/i.test(job.location ?? "")
        ? "365 Dupont Avenue, Tonawanda, NY 14150"
        : null,
      /kenmore east/i.test(job.location ?? "")
        ? "350 Fries Road, Tonawanda, NY 14150"
        : null,
      /kenmore junior\/senior/i.test(job.location ?? "")
        ? "155 Delaware Road, Kenmore, NY 14217"
        : null,
    ].filter((place): place is string => Boolean(place));
    if (places.length) {
      return places.flatMap((place) => locatePublicPlaces(place));
    }
  }
  return locatePublicPlaces(job.location);
}

function organizationPlacements(
  jobs: readonly PublicMapJobInput[],
): PublicMapPlacement[] {
  const placements = new Map<string, PublicMapPlacement>();
  for (const job of jobs) {
    if (/\bremote\b|\bonline\b/i.test(job.location ?? "")) {
      continue;
    }
    for (const geometry of locateJobPlaces(job)) {
      const key = [
        geometry.precision,
        geometry.coordinates.join(":"),
        geometry.label,
      ].join(":");
      const existing = placements.get(key);
      placements.set(key, {
        geometry,
        count: (existing?.count ?? 0) + 1,
      });
    }
  }
  return [...placements.values()];
}

function buildJobOrganization(
  jobs: readonly PublicMapJobInput[],
): PublicMapItem {
  const ordered = [...jobs].sort(
    (left, right) =>
      geometryRank(right) - geometryRank(left) ||
      Number(Boolean(right.markerImage)) - Number(Boolean(left.markerImage)) ||
      left.title.localeCompare(right.title),
  );
  const primary = ordered[0]!;
  const location = primary.location ?? "Location not published";
  const mapPlacements = organizationPlacements(jobs);
  const hasVerifiedPlace = mapPlacements.some(
    (placement) => placement.geometry.precision === "address",
  );
  const primaryGeometry =
    mapPlacements.length === 1 ? mapPlacements[0]!.geometry : null;
  const openingCount = ordered.length;
  const checkedAt = [...ordered]
    .map((job) => job.checkedAt)
    .sort((left, right) => right.localeCompare(left))[0]!;
  return {
    id: jobOrganizationId(primary.employer),
    kind: "job",
    layers: hasVerifiedPlace ? ["job", "place"] : ["job"],
    title: primary.employer,
    organization: `${openingCount.toLocaleString("en-US")} open ${openingCount === 1 ? "role" : "roles"}`,
    summary: `${openingCount.toLocaleString("en-US")} current source-verified ${openingCount === 1 ? "opening" : "openings"}. Applications continue at the organization-owned listing source.`,
    locationLabel: location,
    facts: [
      location,
      `${openingCount.toLocaleString("en-US")} current ${openingCount === 1 ? "opening" : "openings"}`,
    ],
    sourceName: primary.sourceName,
    sourceUrl: null,
    detailPath: primary.employerPath,
    image: primary.image
      ? {
          src: primary.image.localPath,
          alt: primary.image.alt,
          sourceUrl: primary.image.sourceUrl,
        }
      : null,
    markerImage: primary.markerImage
      ? {
          src: primary.markerImage.localPath,
          alt: primary.markerImage.alt,
          sourceUrl: primary.markerImage.sourceUrl,
        }
      : null,
    date: null,
    freshnessLabel: formatCheckedAt(checkedAt),
    geometry: primaryGeometry,
    mapPlacements,
    openings: ordered.map((job) => ({
      id: job.id,
      title: job.title,
      detailPath: job.detailPath,
      sourceUrl: job.applicationUrl ?? job.sourceUrl,
      locationLabel: job.location ?? "Location not published",
      compensation: job.pay,
      deadline: job.deadline,
      freshnessLabel: formatCheckedAt(job.checkedAt),
    })),
  };
}

/**
 * Organizations are the stable map identity; their current openings are the
 * replaceable records produced by each source refresh.
 */
function collapseJobsByOrganization(
  jobs: readonly PublicMapJobInput[],
): PublicMapItem[] {
  const organizations = new Map<string, PublicMapJobInput[]>();
  for (const job of jobs) {
    const identity = canonicalOrganizationKey(job.employer) || job.employer;
    const existing = organizations.get(identity);
    if (existing) {
      existing.push(job);
    } else {
      organizations.set(identity, [job]);
    }
  }
  return [...organizations.values()]
    .map(buildJobOrganization)
    .sort((left, right) => left.title.localeCompare(right.title));
}

function buildEvent(event: PublicMapEventInput): PublicMapItem {
  const date =
    event.upcomingDate === undefined ? event.startDate : event.upcomingDate;
  return {
    id: `event:${event.id}`,
    kind: "event",
    title: event.name,
    organization: `Hosted by ${event.host}`,
    summary: `${event.type}. For ${event.audience}.`,
    locationLabel: event.venue,
    facts: [event.dateOrCadence, event.venue],
    sourceName: event.host,
    sourceUrl: event.sourceUrl,
    detailPath: event.detailPath,
    image:
      event.imagePath && event.imageAlt
        ? {
            src: event.imagePath,
            alt: event.imageAlt,
            sourceUrl: event.imageSourceUrl,
          }
        : null,
    markerImage:
      event.imagePath && event.imageAlt
        ? {
            src: event.imagePath,
            alt: event.imageAlt,
            sourceUrl: event.imageSourceUrl,
          }
        : null,
    date,
    freshnessLabel: event.isRecurring
      ? "Recurring event"
      : "Host-published event",
    geometry: locateEventPlace(event),
  };
}

const VERIFIED_EVENT_VENUE_ADDRESSES: ReadonlyArray<
  readonly [pattern: RegExp, address: string]
> = [
  [
    /clinical and translational research center|murphy family seminar/i,
    "875 Ellicott Street, Buffalo, NY 14203",
  ],
  [
    /hyatt regency buffalo|two fountain plaza/i,
    "2 Fountain Plaza, Buffalo, NY 14202",
  ],
  [/the powerhouse/i, "140 Lee Street, Buffalo, NY 14210"],
  [/shea'?s buffalo theatre/i, "646 Main Street, Buffalo, NY 14202"],
  [/buffalo convention center/i, "153 Franklin Street, Buffalo, NY 14202"],
  [/davis hall/i, "105 White Road, Buffalo, NY 14260"],
  [/o'?brian hall/i, "211 Mary Talbert Way, Buffalo, NY 14260"],
];

function locateEventPlace(
  event: PublicMapEventInput,
): PublicMapGeometry | null {
  if (/shared with registered participants/i.test(event.venue)) {
    return null;
  }
  const verifiedVenueAddress = VERIFIED_EVENT_VENUE_ADDRESSES.find(
    ([pattern]) => pattern.test(event.venue),
  )?.[1];
  return locatePublicPlace(verifiedVenueAddress ?? event.venue);
}

function eventIdentity(event: PublicMapEventInput): string {
  const identity = event.seriesKey || event.name;
  return identity
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/**
 * A recurring event is one thing on the map. Dated source records are its
 * occurrences, so the public surface uses the next dated occurrence rather
 * than making every future date compete as a separate result.
 */
function collapseEventOccurrences(
  events: readonly PublicMapEventInput[],
): PublicMapItem[] {
  const eventSeries = new Map<string, PublicMapEventInput[]>();

  for (const event of events) {
    const identity = eventIdentity(event) || event.id;
    const occurrences = eventSeries.get(identity);
    if (occurrences) {
      occurrences.push(event);
    } else {
      eventSeries.set(identity, [event]);
    }
  }

  return [...eventSeries.values()].map((occurrences) => {
    const nextOccurrence = [...occurrences].sort((left, right) => {
      const leftDate =
        left.upcomingDate === undefined ? left.startDate : left.upcomingDate;
      const rightDate =
        right.upcomingDate === undefined ? right.startDate : right.upcomingDate;
      if (leftDate && rightDate) {
        const dateOrder = leftDate.localeCompare(rightDate);
        if (dateOrder !== 0) {
          return dateOrder;
        }
      }
      if (leftDate) {
        return -1;
      }
      if (rightDate) {
        return 1;
      }
      return (
        Number(Boolean(locatePublicPlace(right.venue))) -
          Number(Boolean(locatePublicPlace(left.venue))) ||
        Number(left.isRecurring) - Number(right.isRecurring) ||
        left.id.localeCompare(right.id)
      );
    })[0]!;
    const item = buildEvent(nextOccurrence);

    return occurrences.length > 1
      ? { ...item, freshnessLabel: "Next occurrence" }
      : item;
  });
}

function permanentVenue(): PublicMapItem {
  return {
    id: "venue:469-franklin",
    kind: "venue",
    layers: ["place"],
    title: "469 Franklin Makerspace",
    organization: "Buffalo Projects permanent venue",
    summary: "A permanent place for useful local work, learning, and making.",
    locationLabel: "469 Franklin Street, Buffalo, NY 14202",
    facts: ["469 Franklin Street", "Buffalo, New York"],
    sourceName: "Buffalo Projects",
    sourceUrl: null,
    detailPath: null,
    image: null,
    markerImage: {
      src: "/favicon.svg",
      alt: "Buffalo Projects mark",
      sourceUrl: null,
    },
    date: null,
    freshnessLabel: "Permanent venue",
    geometry: locatePublicPlace("469 Franklin Street Buffalo NY"),
  };
}

function openCohort(): PublicMapItem {
  return {
    id: "cohort:open-cohort",
    kind: "cohort",
    title: "Open Cohort",
    organization: "Buffalo Projects",
    summary:
      "A planned free, in-person room for learning and building with AI. No dates are announced yet.",
    locationLabel: "469 Franklin Makerspace",
    facts: ["Free and in person", "Beginners and unfinished work are welcome"],
    sourceName: "Buffalo Projects",
    sourceUrl: null,
    detailPath: "/?item=cohort%3Aopen-cohort",
    image: null,
    markerImage: {
      src: "/favicon.svg",
      alt: "Buffalo Projects mark",
      sourceUrl: null,
    },
    date: null,
    freshnessLabel: "Planning now",
    geometry: locatePublicPlace("469 Franklin Street Buffalo NY"),
  };
}

export function buildPublicMapItems({
  jobs,
  events,
  today,
}: PublicMapBuildInput): PublicMapItem[] {
  const currentEvents = events.filter(
    (event) =>
      !/\b(?:archive|past|stale|inactive|closed)\b/i.test(event.status) &&
      (event.isRecurring ||
        ((event.upcomingDate === undefined
          ? event.startDate
          : event.upcomingDate) ?? "") >= today),
  );
  return [
    permanentVenue(),
    openCohort(),
    ...collapseEventOccurrences(currentEvents),
    ...collapseJobsByOrganization(jobs),
  ];
}

export function filterPublicMapItems(
  items: readonly PublicMapItem[],
  view: Pick<PublicMapView, "query" | "layers">,
): PublicMapItem[] {
  const layers = new Set(view.layers);
  const query = view.query.trim().toLocaleLowerCase();
  return items.flatMap((item) => {
    if (!publicMapItemLayers(item).some((layer) => layers.has(layer))) {
      return [];
    }
    if (!query) {
      return projectItemForLayers(item, layers);
    }
    return [
      item.title,
      item.organization,
      item.summary,
      item.locationLabel,
      item.sourceName,
      ...item.facts,
      ...(item.openings?.flatMap((opening) => [
        opening.title,
        opening.locationLabel,
        opening.compensation ?? "",
      ]) ?? []),
    ]
      .join(" ")
      .toLocaleLowerCase()
      .includes(query)
      ? [projectItemForLayers(item, layers)]
      : [];
  });
}

export function publicMapItemLayers(
  item: PublicMapItem,
): readonly PublicMapLayer[] {
  if (item.layers) {
    return item.layers;
  }
  switch (item.kind) {
    case "job":
      return ["job"];
    case "event":
      return ["event"];
    case "venue":
      return ["place"];
    case "cohort":
      return ["cohort"];
  }
}

function projectItemForLayers(
  item: PublicMapItem,
  layers: ReadonlySet<PublicMapLayer>,
): PublicMapItem {
  if (item.kind !== "job" || layers.has("job") || !layers.has("place")) {
    return item;
  }
  const placePlacements = item.mapPlacements?.filter(
    (placement) => placement.geometry.precision === "address",
  );
  if (!placePlacements?.length) {
    return item;
  }
  return {
    ...item,
    geometry:
      placePlacements.length === 1 ? placePlacements[0]!.geometry : null,
    mapPlacements: placePlacements,
  };
}

function defaultLayers(pathname: string): PublicMapLayer[] {
  if (pathname === "/jobs" || pathname.startsWith("/jobs?")) {
    return ["job"];
  }
  if (pathname === "/events" || pathname.startsWith("/events?")) {
    return ["event"];
  }
  return [...ALL_LAYERS];
}

export function readPublicMapView(
  pathname: string,
  params: URLSearchParams,
): PublicMapView {
  const requestedLayers = params
    .get("layers")
    ?.split(",")
    .map((layer) => (layer === "venue" ? "place" : layer))
    .filter((layer): layer is PublicMapLayer =>
      ALL_LAYERS.includes(layer as PublicMapLayer),
    )
    .filter((layer, index, allLayers) => allLayers.indexOf(layer) === index);
  return {
    query: (params.get("q") ?? "").slice(0, 120),
    layers: requestedLayers?.length ? requestedLayers : defaultLayers(pathname),
    selectedId: params.get("item"),
  };
}
