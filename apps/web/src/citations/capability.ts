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
    "Pay employers posted in current openings, by role: how many postings and employers, lowest, highest and typical range. Never estimated; a role needs five postings that state pay. occupation adds what New York State publishes for WNY: employment, wages and the ten-year outlook, cited apart.",
  by: "Buffalo Projects",
  effect: "reads",
  path: "/data/jobs",
  input: getPayByRoleInputSchema,
  output: getPayByRoleOutputSchema,
  run: async (input) =>
    publishedPayByRole(input, await readBuffaloNowProjection()),
});
