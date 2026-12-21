import {
  IndustryEmploymentSchema,
  type IndustryEmployment,
} from "./industryEmployment";

import committed from "@/data/industry-employment.json";

let parsed: IndustryEmployment | undefined;

/** The committed BLS industry file, checked against its schema once. */
export function industryEmployment(): IndustryEmployment {
  parsed ??= IndustryEmploymentSchema.parse(committed);
  return parsed;
}
