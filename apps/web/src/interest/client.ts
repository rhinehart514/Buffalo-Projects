// Interest calls for pages and settings. Client-safe: contracts and the request helper only.

import {
  interestListSchema,
  interestMatchesSchema,
  interestStateSchema,
  interestStatesSchema,
  targetKey,
  type ExpressInterestInput,
  type Interest,
  type InterestMatch,
  type InterestState,
  type InterestTarget,
} from "./contracts";

import { clientRequest } from "@/services/http/clientRequest";

const JSON_HEADERS = { "content-type": "application/json" };

export const interestClient = {
  /** This person's state for the targets on a page, by `kind:id`. */
  async states(
    targets: readonly Pick<InterestTarget, "kind" | "id">[],
  ): Promise<Record<string, InterestState>> {
    const query = encodeURIComponent(targets.map(targetKey).join(","));
    return interestStatesSchema.parse(
      await clientRequest<unknown>(`/api/interest?targets=${query}`, {
        cache: "no-store",
      }),
    ).states;
  },

  async mine(): Promise<Interest[]> {
    return interestListSchema.parse(
      await clientRequest<unknown>("/api/interest", { cache: "no-store" }),
    ).interests;
  },

  /** New listings for what this person asked to hear about. */
  async matches(): Promise<InterestMatch[]> {
    return interestMatchesSchema.parse(
      await clientRequest<unknown>("/api/interest/matches", {
        cache: "no-store",
      }),
    ).matches;
  },

  async express(input: ExpressInterestInput): Promise<InterestState> {
    const body = await clientRequest<{ state: unknown }>("/api/interest", {
      method: "PUT",
      headers: JSON_HEADERS,
      body: JSON.stringify(input),
    });
    return interestStateSchema.parse(body.state);
  },

  async withdraw(target: Pick<InterestTarget, "kind" | "id">): Promise<void> {
    await clientRequest("/api/interest", {
      method: "DELETE",
      headers: JSON_HEADERS,
      body: JSON.stringify({ target }),
    });
  },
};
