import {
  getPayByRoleInputSchema,
  getPayByRoleOutputSchema,
  publishedPayByRole,
} from "./payByRole";

import { defineCapability } from "@/kernel/contract";
import { readBuffaloNowProjection } from "@/queries/buffaloNow";

export const getPayByRole = defineCapability({
  name: "get_pay_by_role",
  title: "Get posted pay by role in Buffalo",
  about:
    "Pay Buffalo and WNY employers posted in current openings, by role: for each role and pay period (hourly or yearly, never mixed), the postings and employers behind it, the lowest and highest posted amounts and the typical range, as of the date checked. Only employer-posted pay, never estimated; a role appears only with at least five postings that state pay. Pass occupation to also get what New York State publishes for that occupation in its Western New York region (employment, median, entry and experienced wages, the ten-year outlook and openings a year), under occupation, each source cited and never blended with posted pay.",
  by: "Buffalo Projects",
  effect: "reads",
  path: "/data/jobs",
  input: getPayByRoleInputSchema,
  output: getPayByRoleOutputSchema,
  run: async (input) =>
    publishedPayByRole(input, await readBuffaloNowProjection()),
});
