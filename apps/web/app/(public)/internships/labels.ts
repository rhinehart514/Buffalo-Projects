import type {
  INTERNSHIP_PAY,
  INTERNSHIP_SEASONS,
} from "@/jobs/internshipOffers/schema";
import type { SchoolYear } from "@/jobs/schoolYears";

export const YEAR_LABELS: Record<SchoolYear, string> = {
  freshman: "First year",
  sophomore: "Second year",
  junior: "Third year",
  senior: "Fourth year",
  "grad-student": "Grad student",
  "recent-grad": "Recent grad",
};

export const SEASON_LABELS: Record<
  (typeof INTERNSHIP_SEASONS)[number],
  string
> = {
  spring: "Spring",
  summer: "Summer",
  fall: "Fall",
  "year-round": "Year-round",
  rolling: "Rolling start",
};

export const PAY_LABELS: Record<(typeof INTERNSHIP_PAY)[number], string> = {
  paid: "Paid",
  stipend: "Stipend",
  unpaid: "Unpaid",
};

export const WORK_MODE_LABELS = {
  onsite: "On site",
  hybrid: "Hybrid",
  remote: "Remote",
} as const;
