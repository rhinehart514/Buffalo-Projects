import { publicOrganizationSchema, type PublicOrganization } from "./contracts";

export function publicResourceContents(uri: URL, value: PublicOrganization) {
  const parsed = publicOrganizationSchema.parse(value);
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
