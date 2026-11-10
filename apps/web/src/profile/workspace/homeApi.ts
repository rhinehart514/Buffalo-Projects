// The owner reads behind Home. Home adds no route of its own: it reads the
// Grid's import, checks and handoffs through the project-import API and
// composes them here, so Home can never see more than the Grid already shows
// its owner.

import {
  projectCheckSchema,
  type Handoff,
  type ProjectCheck,
} from "@buffalo/schema";
import { z } from "zod";

import { repositoryTaskSchema } from "@/agentDelegation/repositoryTaskContracts";
import { ClientRequestError, clientRequest } from "@/lib/http/clientRequest";
import { importStateSchema, type ImportState } from "@/projectImport/model";

const homeReadSchema = z.object({
  state: importStateSchema.nullable(),
  checks: z.array(projectCheckSchema),
  handoffs: z.array(repositoryTaskSchema),
});

export interface HomeRead {
  readonly state: ImportState | null;
  readonly checks: readonly ProjectCheck[];
  readonly handoffs: readonly Handoff[];
}

const NOTHING: HomeRead = { state: null, checks: [], handoffs: [] };

export interface HomeApi {
  read: () => Promise<HomeRead>;
  handOff: (repo: string, problem: string) => Promise<void>;
}

export const homeApi: HomeApi = {
  async read() {
    try {
      const raw = await clientRequest<unknown>("/api/project-import", {
        cache: "no-store",
      });
      const parsed = homeReadSchema.parse(raw);
      return {
        state: parsed.state as ImportState | null,
        checks: parsed.checks,
        handoffs: parsed.handoffs,
      };
    } catch (problem) {
      // An account the Grid isn't open to has nothing to compose yet.
      if (problem instanceof ClientRequestError && problem.status === 403) {
        return NOTHING;
      }
      throw problem;
    }
  },
  async handOff(repo, problem) {
    await clientRequest("/api/project-import/handoffs", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ repo, kind: "fix", problem }),
    });
  },
};
