import { OrganizationCapabilityError } from "./capabilities";
import {
  createPublicOrganizationReader,
  findOrganizationInputSchema,
  findOrganizationOutputSchema,
  getOrganizationInputSchema,
  getOrganizationOutputSchema,
  ORGANIZATION_CONTRACT_VERSION,
  type PublicOrganizationReader,
} from "./publicAnswer";

import { CannotCall, defineCapability } from "@/kernel/contract";

/** The same reason, as one a caller can act on: later may work. */
async function orUnavailable<T>(read: Promise<T>): Promise<T> {
  try {
    return await read;
  } catch (error) {
    if (error instanceof OrganizationCapabilityError) {
      throw new CannotCall("unavailable", error.message, { cause: error });
    }
    throw error;
  }
}

/** Organizations as this reader has them; a test hands in its own. */
export function organizationCapabilities(
  reader: PublicOrganizationReader = createPublicOrganizationReader(),
) {
  const find = defineCapability({
    name: "find_organizations",
    title: "Find Organizations",
    about:
      "Find source-backed Buffalo and WNY Organizations by name, alias, description or website, or omit query to browse them all a page at a time. Read-only.",
    by: "Buffalo Projects",
    effect: "reads",
    path: "/organizations",
    input: findOrganizationInputSchema,
    output: findOrganizationOutputSchema,
    async run({ query, limit, cursor }) {
      const offset = Number(cursor ?? "0");
      const found = await orUnavailable(
        reader.findOrganizations({ query, limit: offset + limit + 1 }),
      );
      return {
        contractVersion: ORGANIZATION_CONTRACT_VERSION,
        query: query ?? "",
        results: found.slice(offset, offset + limit),
        pagination: {
          limit,
          nextCursor:
            found.length > offset + limit ? String(offset + limit) : null,
        },
        boundaries: {
          sourceOwnership:
            "Sources retain authority over their Jobs, Events, rules, and decisions.",
          privacy: "This read does not create, save, or publish private work.",
        },
      };
    },
  });
  const get = defineCapability({
    name: "get_organization",
    title: "Get an Organization",
    about:
      "Get one public Organization with its sources and the current Jobs and Events those sources state, plus what its page shows: the offerings it published, its open roles with days up and employer-posted pay, and the pulse lines on top. With activity true, also its current Jobs and Events as a short list.",
    by: "Buffalo Projects",
    effect: "reads",
    path: "/organizations",
    input: getOrganizationInputSchema,
    output: getOrganizationOutputSchema,
    async run({ idOrSlug, activity, include, limit }) {
      const organization = await orUnavailable(
        reader.getOrganization(idOrSlug),
      );
      return {
        contractVersion: ORGANIZATION_CONTRACT_VERSION,
        organization,
        activity:
          activity && organization
            ? await orUnavailable(
                reader.listOrganizationActivity({
                  organizationId: organization.id,
                  include,
                  limit,
                }),
              )
            : undefined,
      };
    },
  });
  return { find, get };
}

export const { find: findOrganizations, get: getOrganization } =
  organizationCapabilities();
