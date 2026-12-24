import { employerNameKey } from "@/publicData/employerNames";

/** The key an organization's stored image is found by. */
export function jobImageOrganizationKey(value: string): string {
  return employerNameKey(value);
}
