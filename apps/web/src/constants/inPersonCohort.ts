/**
 * The current public contract for the first room. Dates stay unpublished until
 * the venue and operating details are confirmed.
 */
export const IN_PERSON_COHORT = {
  area: "Buffalo",
  place: "469 Franklin Makerspace",
  capacity: "Up to 12 people",
  format: "In-person room",
  focus: "Learning and building with AI",
  cost: "Free",
  schedule: "Twice monthly, 5–8 PM",
} as const;

export const IN_PERSON_COHORT_FACTS = [
  ["Place", IN_PERSON_COHORT.place],
  ["Capacity", IN_PERSON_COHORT.capacity],
  ["Format", IN_PERSON_COHORT.format],
  ["Focus", IN_PERSON_COHORT.focus],
  ["Cost", IN_PERSON_COHORT.cost],
  ["Schedule", IN_PERSON_COHORT.schedule],
] as const;
