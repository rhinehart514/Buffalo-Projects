import type { RawJobPosting } from "../types";

import type { employmentTypeFromText } from "./http";

export function opportunityKindFromEmployment(
  type: ReturnType<typeof employmentTypeFromText>,
): RawJobPosting["opportunityKind"] {
  switch (type) {
    case "internship":
      return "internship";
    case "contract":
      return "contract";
    case "temporary":
    case "seasonal":
      return "temporary";
    default:
      return "job";
  }
}
