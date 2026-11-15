import { invalidatePublicReadModel } from "@/lib/publicReadCache";

export function invalidateOrganizationPublicReads(): void {
  invalidatePublicReadModel("organizations");
}
