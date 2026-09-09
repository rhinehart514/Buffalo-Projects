import {
  publicOrganizationSchema,
  publicSpaceSchema,
  publicCohortSchema,
  type PublicOrganization,
  type PublicSpace,
  type PublicCohort,
} from "./contracts";

export function publicResourceContents(
  uri: URL,
  value: PublicOrganization | PublicSpace | PublicCohort,
) {
  const parsed =
    value.kind === "organization"
      ? publicOrganizationSchema.parse(value)
      : value.kind === "space"
        ? publicSpaceSchema.parse(value)
        : publicCohortSchema.parse(value);
  return {
    contents: [
      {
        uri: uri.href,
        mimeType: "application/json",
        text: JSON.stringify(parsed),
      },
    ],
  };
}
