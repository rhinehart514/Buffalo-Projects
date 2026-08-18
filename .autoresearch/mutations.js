const TARGET = 'apps/web/src/map/publicMap.ts';

function insertAddress(state, entry) {
  const needle = '  {\n    pattern: /469 franklin/i,';
  state[TARGET] = state[TARGET].replace(needle, `${entry}${needle}`);
  return state;
}

function insertArea(state, entry) {
  const needle = '  {\n    pattern: /niagara falls/i,';
  state[TARGET] = state[TARGET].replace(needle, `${entry}${needle}`);
  return state;
}

function insertJobRule(state, rule) {
  const needle =
    'function locateJobPlaces(job: PublicMapJobInput): PublicMapGeometry[] {\n';
  state[TARGET] = state[TARGET].replace(needle, `${needle}${rule}`);
  return state;
}

module.exports = [
  {
    name: 'connect CTRC venue name to 875 Ellicott Street',
    apply: (state) => {
      insertAddress(
        state,
        `  {\n    pattern: /875 ellicott/i,\n    label: "Clinical and Translational Research Center",\n    coordinates: [-78.866641304288, 42.901923908508],\n    provider: "us-census-geocoder",\n    verifiedAt: "2026-08-18",\n  },\n`,
      );
      state[TARGET] = state[TARGET].replace(
        '> = [\n  [/the powerhouse/i,',
        '> = [\n  [/clinical and translational research center|murphy family seminar/i, "875 Ellicott Street, Buffalo, NY 14203"],\n  [/the powerhouse/i,',
      );
      return state;
    },
  },
  {
    name: 'connect Hyatt venue name to Two Fountain Plaza',
    apply: (state) => {
      insertAddress(
        state,
        `  {\n    pattern: /(?:2|two) fountain plaza/i,\n    label: "Hyatt Regency Buffalo",\n    coordinates: [-78.8738386, 42.8880544],\n    verifiedAt: "2026-08-18",\n  },\n`,
      );
      state[TARGET] = state[TARGET].replace(
        '> = [\n  [/the powerhouse/i,',
        '> = [\n  [/hyatt regency buffalo/i, "Two Fountain Plaza, Buffalo, NY 14202"],\n  [/the powerhouse/i,',
      );
      return state;
    },
  },
  {
    name: 'connect Northrop Buffalo location to Amherst facility',
    apply: (state) => {
      insertAddress(
        state,
        `  {\n    pattern: /1740 wehrle/i,\n    label: "Northrop Grumman Amherst facility",\n    coordinates: [-78.72957579733, 42.956758680285],\n    provider: "us-census-geocoder",\n    verifiedAt: "2026-08-18",\n  },\n`,
      );
      return insertJobRule(
        state,
        `  if (/northrop grumman/i.test(job.employer) && /new york-buffalo/i.test(job.location ?? "")) {\n    return locatePublicPlaces("1740 Wehrle Drive, Williamsville, NY 14221");\n  }\n`,
      );
    },
  },
  {
    name: 'place GCEDC event at 99 MedTech Drive',
    apply: (state) =>
      insertAddress(
        state,
        `  {\n    pattern: /99 medtech/i,\n    label: "GCEDC at Upstate MedTech Park",\n    coordinates: [-78.1381436, 43.0141973],\n    verifiedAt: "2026-08-18",\n  },\n`,
      ),
  },
  {
    name: 'place Integer Alden roles at the published plant',
    apply: (state) => {
      insertAddress(
        state,
        `  {\n    pattern: /11900 walden/i,\n    label: "Integer Alden plant",\n    coordinates: [-78.545018036792, 42.936520379287],\n    provider: "us-census-geocoder",\n    verifiedAt: "2026-08-18",\n  },\n`,
      );
      return insertJobRule(
        state,
        `  if (/integer holdings|greatbatch/i.test(job.employer) && /alden plant/i.test(job.location ?? "")) {\n    return locatePublicPlaces("11900 Walden Avenue, Alden, NY 14004");\n  }\n`,
      );
    },
  },
  {
    name: 'place library jobs at their named branches',
    apply: (state) => {
      insertAddress(
        state,
        `  {\n    pattern: /160 delaware road/i,\n    label: "Kenmore Branch Library",\n    coordinates: [-78.868203189199, 42.966840702025],\n    provider: "us-census-geocoder",\n    verifiedAt: "2026-08-18",\n  },\n`,
      );
      return insertJobRule(
        state,
        `  if (/buffalo & erie county public library/i.test(job.employer)) {\n    if (/^central library, buffalo/i.test(job.location ?? "")) {\n      return locatePublicPlaces("1 Lafayette Square, Buffalo, NY 14203");\n    }\n    if (/kenmore branch/i.test(job.location ?? "")) {\n      return locatePublicPlaces("160 Delaware Road, Kenmore, NY 14217");\n    }\n  }\n`,
      );
    },
  },
  {
    name: 'add missing WNY municipality coverage',
    apply: (state) =>
      insertArea(
        state,
        `  {\n    pattern: /grand island/i,\n    label: "Grand Island area",\n    coordinates: [-78.9617, 43.0331],\n  },\n  {\n    pattern: /getzville/i,\n    label: "Getzville area",\n    coordinates: [-78.7548, 43.0234],\n  },\n  {\n    pattern: /blasdell/i,\n    label: "Blasdell area",\n    coordinates: [-78.8234, 42.7973],\n  },\n`,
      ),
  },
  {
    name: 'place remaining named Roswell buildings',
    apply: (state) => {
      insertAddress(
        state,
        `  {\n    pattern: /901 washington/i,\n    label: "Roswell Park 901 Washington",\n    coordinates: [-78.8688602, 42.8982609],\n    verifiedAt: "2026-08-18",\n  },\n`,
      );
      return insertJobRule(
        state,
        `  if (/roswell park/i.test(job.employer)) {\n    if (/^901 washington$/i.test(job.location?.trim() ?? "")) {\n      return locatePublicPlaces("901 Washington Street, Buffalo, NY 14203");\n    }\n    if (/buff life sciences/i.test(job.location ?? "")) {\n      return locatePublicPlaces("665 Elm Street, Buffalo, NY 14263");\n    }\n  }\n`,
      );
    },
  },
  {
    name: 'place Buffalo AKG roles at the museum',
    apply: (state) => {
      insertAddress(
        state,
        `  {\n    pattern: /1285 elmwood/i,\n    label: "Buffalo AKG Art Museum",\n    coordinates: [-78.87690858337, 42.932037815764],\n    provider: "us-census-geocoder",\n    verifiedAt: "2026-08-18",\n  },\n`,
      );
      return insertJobRule(
        state,
        `  if (/buffalo akg art museum/i.test(job.employer)) {\n    return locatePublicPlaces("1285 Elmwood Avenue, Buffalo, NY 14222");\n  }\n`,
      );
    },
  },
  {
    name: 'place Buffalo Philharmonic role at Kleinhans Music Hall',
    apply: (state) => {
      insertAddress(
        state,
        `  {\n    pattern: /3 symphony circle/i,\n    label: "Kleinhans Music Hall",\n    coordinates: [-78.882576780888, 42.90253355105],\n    provider: "us-census-geocoder",\n    verifiedAt: "2026-08-18",\n  },\n`,
      );
      return insertJobRule(
        state,
        `  if (/buffalo philharmonic orchestra/i.test(job.employer)) {\n    return locatePublicPlaces("3 Symphony Circle, Buffalo, NY 14201");\n  }\n`,
      );
    },
  },
  {
    name: 'place Burchfield Penney role at the art center',
    apply: (state) => {
      insertAddress(
        state,
        `  {\n    pattern: /1300 elmwood/i,\n    label: "Burchfield Penney Art Center",\n    coordinates: [-78.877084581894, 42.93340653642],\n    provider: "us-census-geocoder",\n    verifiedAt: "2026-08-18",\n  },\n`,
      );
      return insertJobRule(
        state,
        `  if (/burchfield penney art center/i.test(job.employer)) {\n    return locatePublicPlaces("1300 Elmwood Avenue, Buffalo, NY 14222");\n  }\n`,
      );
    },
  },
  {
    name: 'place Shea role at Shea Buffalo Theatre',
    apply: (state) =>
      insertJobRule(
        state,
        `  if (/shea'?s performing arts center/i.test(job.employer)) {\n    return locatePublicPlaces("646 Main Street, Buffalo, NY 14202");\n  }\n`,
      ),
  },
  {
    name: 'place DYouville roles at the main campus',
    apply: (state) => {
      insertAddress(
        state,
        `  {\n    pattern: /320 porter/i,\n    label: "D’Youville University",\n    coordinates: [-78.890054959948, 42.902441112171],\n    provider: "us-census-geocoder",\n    verifiedAt: "2026-08-18",\n  },\n`,
      );
      return insertJobRule(
        state,
        `  if (/d.youville university/i.test(job.employer)) {\n    return locatePublicPlaces("320 Porter Avenue, Buffalo, NY 14201");\n  }\n`,
      );
    },
  },
  {
    name: 'place Ironworkers role at its source address',
    apply: (state) =>
      insertAddress(
        state,
        `  {\n    pattern: /196 orchard park road/i,\n    label: "Ironworkers Local 6 JATC",\n    coordinates: [-78.788695014542, 42.838065495626],\n    provider: "us-census-geocoder",\n    verifiedAt: "2026-08-18",\n  },\n`,
      ),
  },
  {
    name: 'place Town of Amherst application address',
    apply: (state) =>
      insertAddress(
        state,
        `  {\n    pattern: /5583 main/i,\n    label: "Town of Amherst offices",\n    coordinates: [-78.745179339604, 42.962723447266],\n    provider: "us-census-geocoder",\n    verifiedAt: "2026-08-18",\n  },\n`,
      ),
  },
];
