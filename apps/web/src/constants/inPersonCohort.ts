/** Public details that may change as the in-person cohort format takes shape. */
export const IN_PERSON_COHORT = {
  area: "Allentown",
  place: "makerspaces in Allentown",
  format: "Small working groups",
  cost: "Free",
  schedule: "Shaped around the group",
} as const;

export const IN_PERSON_COHORT_FACTS = [
  ["Place", IN_PERSON_COHORT.place],
  ["Format", IN_PERSON_COHORT.format],
  ["Cost", IN_PERSON_COHORT.cost],
  ["Schedule", IN_PERSON_COHORT.schedule],
] as const;
